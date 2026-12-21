import SwiftUI
import BackgroundTasks
import UserNotifications

@MainActor
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        // ish boshida iOS ilovani fonda uyg'otishi uchun
        BGTaskScheduler.shared.register(forTaskWithIdentifier: Tracker.refreshId, using: nil) { task in
            Task { @MainActor in
                Tracker.shared.start()
                await Tracker.shared.sync()
                task.setTaskCompleted(success: true)
            }
        }
        // joylashuv hodisasi bilan (ilova yopiq bo'lsa ham) uyg'onganda shu yerdan boshlanadi
        Tracker.shared.start()
        return true
    }

    func applicationWillTerminate(_ application: UIApplication) {
        Tracker.shared.appWillTerminate()
    }

    // ilova ochiq paytda ham bildirishnoma ko'rinsin
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound]
    }
}

@main
struct MontajchiApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var model = AppModel()
    @StateObject private var tracker = Tracker.shared
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .environmentObject(tracker)
                .tint(Color.ink)
                .preferredColorScheme(.light)
                .task { await model.boot() }
                .onChange(of: phase) { p in
                    if p == .active { Task { await model.refresh() } }
                }
                .onReceive(NotificationCenter.default.publisher(for: .loggedOut)) { _ in model.screen = .login }
        }
    }
}

enum Screen { case loading, login, consent, ready, main }

@MainActor
final class AppModel: ObservableObject {
    @Published var screen: Screen = .loading
    @Published var state: [String: Any] = [:]
    @Published var offline = false

    var workerName: String { ((state["worker"] as? [String: Any])?["name"] as? String) ?? Store.shared.name }
    var settings: [String: Any] { (state["settings"] as? [String: Any]) ?? Store.shared.settings }
    var today: [String: Any] { (state["today"] as? [String: Any]) ?? [:] }

    func boot() async {
        if !Store.shared.loggedIn { screen = .login; return }
        await refresh(first: true)
    }

    func refresh(first: Bool = false) async {
        let st = Store.shared
        guard st.loggedIn else { screen = .login; return }
        let t = Tracker.shared
        await t.refreshNotif()
        t.refreshServices()
        t.start()
        let r = await Api.call("GET", "/state")
        if r.status == 401 { st.logoutLocal(); t.stop(); screen = .login; return }
        offline = !r.ok
        if r.ok {
            state = r.body
            st.saveSettings(r.body["settings"] as? [String: Any])
            if let n = (r.body["worker"] as? [String: Any])?["name"] as? String { st.name = n }
        }
        if first || screen == .loading || screen == .login {
            let consent = ((state["worker"] as? [String: Any])?["consent"] as? Bool) ?? true
            screen = !consent ? .consent : !t.ready ? .ready : .main
        }
    }

    /// nil = muvaffaqiyat, aks holda xato matni
    func login(url raw: String, login: String, password: String) async -> String? {
        var url = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if !url.hasPrefix("http://") && !url.hasPrefix("https://") { url = "https://" + url }
        while url.hasSuffix("/") { url.removeLast() }
        let st = Store.shared
        st.server = url
        let r = await Api.call("POST", "/login", ["login": login, "password": password, "device_id": st.deviceId, "model": Tracker.model], base: url)
        guard r.ok, let token = r.body["token"] as? String else { return r.error }
        st.clearQueue()
        st.token = token
        st.setBool("gpsOn", true)
        st.saveSettings(r.body["settings"] as? [String: Any])
        state = r.body
        if let n = (r.body["worker"] as? [String: Any])?["name"] as? String { st.name = n }
        await refresh(first: true)
        return nil
    }

    func consent() async -> String? {
        let r = await Api.call("POST", "/consent", [:])
        guard r.ok else { return r.error }
        state = r.body
        screen = Tracker.shared.ready ? .main : .ready
        return nil
    }

    func logout() async {
        _ = await Api.call("POST", "/logout", [:])
        Store.shared.logoutLocal()
        Tracker.shared.stop()
        state = [:]
        screen = .login
    }
}
