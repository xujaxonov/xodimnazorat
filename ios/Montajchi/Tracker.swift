import Foundation
import CoreLocation
import UIKit
import UserNotifications
import BackgroundTasks

struct PhoneStatus: Codable {
    var gps: Bool, perm: Bool, bg: Bool, battery_opt: Bool, notif: Bool, autostart: Bool, alarm: Bool
    var battery: Int
    var model: String, version: String, android: String
    var os = "ios"
}

private struct SyncBody: Encodable {
    let points: [QPoint]; let beats: [QBeat]; let events: [QEvent]; let status: PhoneStatus?
}

/// Ish vaqtida joylashuvni kuzatadi va serverga yuboradi. Ish vaqtidan tashqarida GPS'ni o'chirib qo'yadi.
/// iOS ilovani fonda faqat joylashuv xizmati ishlayotgan paytda tirik saqlaydi, shuning uchun:
///  - ish vaqtida: aniq kuzatuv (startUpdatingLocation) + har daqiqada tirik signal;
///  - doim: «sezilarli o'zgarish» kuzatuvi — ilova yopilgan bo'lsa ham iOS uni qayta uyg'otadi;
///  - ish boshida ilova uyg'onmasa: eslatma bildirishnomasi.
@MainActor
final class Tracker: NSObject, ObservableObject, CLLocationManagerDelegate {
    static let shared = Tracker()
    static let refreshId = "uz.camerasamarkand.montajchi.refresh"

    private let lm = CLLocationManager()
    @Published var auth: CLAuthorizationStatus = .notDetermined
    @Published var fullAccuracy = true
    @Published var servicesOn = true
    @Published var notifOK = false
    @Published var running = false
    @Published var lastSync: Int64 = 0
    @Published var lastError: String?

    private var timer: Timer?
    private var syncing = false

    override init() {
        super.init()
        lm.delegate = self
        lm.desiredAccuracy = kCLLocationAccuracyBest
        lm.distanceFilter = kCLDistanceFilterNone
        lm.activityType = .otherNavigation
        lm.pausesLocationUpdatesAutomatically = false
        UIDevice.current.isBatteryMonitoringEnabled = true
        auth = lm.authorizationStatus
        fullAccuracy = lm.accuracyAuthorization == .fullAccuracy
        refreshServices()
        Task { await refreshNotif() }
    }

    // ---------- holat ----------
    var allowed: Bool { auth == .authorizedAlways || auth == .authorizedWhenInUse }
    var always: Bool { auth == .authorizedAlways }
    var gpsOn: Bool { servicesOn && allowed }
    var bgRefresh: Bool { UIApplication.shared.backgroundRefreshStatus == .available }
    var lowPower: Bool { ProcessInfo.processInfo.isLowPowerModeEnabled }
    var ready: Bool { gpsOn && always && fullAccuracy && notifOK && bgRefresh }

    var battery: Int {
        let l = UIDevice.current.batteryLevel
        return l < 0 ? 100 : Int((l * 100).rounded())
    }

    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafePointer(to: &u.machine) { $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) } }
        return "iPhone (\(id))"
    }
    static var version: String { Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "?" }

    func status() -> PhoneStatus {
        PhoneStatus(gps: gpsOn, perm: allowed, bg: always && fullAccuracy, battery_opt: lowPower || !bgRefresh, notif: notifOK,
                    autostart: true, alarm: true, battery: battery, model: Tracker.model, version: Tracker.version,
                    android: "iOS " + UIDevice.current.systemVersion)
    }

    func refreshServices() {
        // locationServicesEnabled asosiy oqimda chaqirilmasligi kerak
        Task.detached {
            let on = CLLocationManager.locationServicesEnabled()
            await MainActor.run { self.servicesOn = on; self.checkGps() }
        }
    }

    func refreshNotif() async {
        let s = await UNUserNotificationCenter.current().notificationSettings()
        notifOK = s.authorizationStatus == .authorized || s.authorizationStatus == .provisional
    }

    // ---------- ruxsatlar ----------
    func requestLocation() {
        switch auth {
        case .notDetermined: lm.requestWhenInUseAuthorization()
        case .authorizedWhenInUse: lm.requestAlwaysAuthorization()
        default: openSettings()
        }
    }
    func requestNotif() async {
        let c = UNUserNotificationCenter.current()
        let s = await c.notificationSettings()
        if s.authorizationStatus == .notDetermined { _ = try? await c.requestAuthorization(options: [.alert, .sound, .badge]) }
        else { openSettings() }
        await refreshNotif()
    }
    func openSettings() {
        if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }
    }

    // ---------- ishga tushirish ----------
    /// Ilova ochilganda, uyg'onganda, kirgandan keyin va har daqiqada chaqiriladi.
    func start() {
        let st = Store.shared
        guard st.loggedIn else { stop(); return }
        if always { lm.startMonitoringSignificantLocationChanges() }
        if Sched.inWindow(st.now()) {
            guard allowed else { return }
            if !running {
                running = true
                st.setBool("gpsOn", true) // ish boshida GPS o'chiq bo'lsa ham hodisa yozilsin
                lm.allowsBackgroundLocationUpdates = true
                lm.showsBackgroundLocationIndicator = true
                lm.startUpdatingLocation()
                timer?.invalidate()
                timer = Timer.scheduledTimer(withTimeInterval: 60, repeats: true) { [weak self] _ in
                    Task { @MainActor in self?.tick() }
                }
                UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["notStarted"])
                tick()
            }
        } else if running {
            finishDay()
        } else {
            scheduleNextDay()
        }
    }

    /// Chiqishda: hammasi to'xtaydi
    func stop() {
        running = false
        timer?.invalidate(); timer = nil
        lm.stopUpdatingLocation()
        lm.stopMonitoringSignificantLocationChanges()
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ["notStarted"])
    }

    /// Ish vaqti tugadi: oxirgi ma'lumot yuboriladi, GPS o'chadi (sezilarli o'zgarish kuzatuvi qoladi).
    private func finishDay() {
        running = false
        timer?.invalidate(); timer = nil
        lm.stopUpdatingLocation()
        Task { await sync() }
        scheduleNextDay()
    }

    private func scheduleNextDay() {
        let st = Store.shared
        guard st.loggedIn else { return }
        let next = Sched.nextStart(st.now())
        let local = Date(timeIntervalSince1970: Double(next - st.offset) / 1000)
        let req = BGAppRefreshTaskRequest(identifier: Tracker.refreshId)
        req.earliestBeginDate = local
        try? BGTaskScheduler.shared.submit(req)
        // ish boshida ilova uyg'onmasa (masalan, qo'lda yopilgan bo'lsa) — eslatma
        let c = UNMutableNotificationContent()
        c.title = "Ish vaqti boshlandi"
        c.body = "Montajchi ilovasini bir marta oching — kuzatuv yoqiladi."
        c.sound = .default
        let delay = max(60, local.timeIntervalSinceNow + 15 * 60)
        let t = UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "notStarted", content: c, trigger: t))
    }

    // ---------- har daqiqalik ish ----------
    private func tick() {
        let st = Store.shared
        let now = st.now()
        guard st.loggedIn, Sched.inWindow(now) else { finishDay(); return }
        refreshServices()
        let gps = gpsOn
        st.addBeat(QBeat(ts: now, gps: gps, battery: battery))
        if battery <= 15 && st.int("lowDay") != now / Sched.DAY {
            st.setInt("lowDay", now / Sched.DAY)
            st.addEvent("battery_low", String(battery))
        }
        // harakatsiz turganda iOS yangi nuqta bermasligi mumkin: oxirgi ma'lum joyni 2 daqiqada bir yozamiz
        if gps, let l = lm.location, now - st.lastPoint.ts >= 110_000, -l.timestamp.timeIntervalSinceNow < 300 {
            record(l, force: true)
        }
        if !gps { notify("GPS'ni yoqing!", "Ish vaqtida joylashuv o'chirilgan. Rahbarga xabar yuborildi.", id: "gps") }
        Task { await sync() }
    }

    private func checkGps() {
        let st = Store.shared
        guard st.loggedIn, Sched.inWindow(st.now()) else { return }
        let on = gpsOn, was = st.bool("gpsOn", true)
        if was && !on {
            st.addEvent("gps_off", allowed ? nil : "ruxsat olib qo'yildi")
            st.setBool("gpsOn", false)
            notify("GPS'ni yoqing!", "Ish vaqtida joylashuv o'chirildi. Rahbarga xabar yuborildi.", id: "gps")
            Task { await sync() }
        } else if !was && on {
            st.addEvent("gps_on")
            st.setBool("gpsOn", true)
            UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: ["gps"])
            Task { await sync() }
        }
    }

    private func record(_ l: CLLocation, force: Bool = false) {
        let st = Store.shared
        let now = st.now()
        guard Sched.inWindow(now), l.horizontalAccuracy >= 0, l.horizontalAccuracy <= 500 else { return }
        var mock = false
        if #available(iOS 15.0, *) { mock = l.sourceInformation?.isSimulatedBySoftware ?? false }
        if mock && st.int("mockDay") != now / Sched.DAY {
            st.setInt("mockDay", now / Sched.DAY)
            st.addEvent("mock", "ios")
        }
        let lp = st.lastPoint
        let d = lp.ts == 0 ? Double.greatestFiniteMagnitude : l.distance(from: CLLocation(latitude: lp.lat, longitude: lp.lng))
        let ts = force ? now : Int64(l.timestamp.timeIntervalSince1970 * 1000) + st.offset
        if force || d >= 20 || ts - lp.ts >= 110_000 {
            st.addPoint(QPoint(ts: ts, lat: l.coordinate.latitude, lng: l.coordinate.longitude, acc: l.horizontalAccuracy,
                               speed: l.speed, mock: mock ? true : nil))
        }
    }

    func notify(_ title: String, _ body: String, id: String) {
        let c = UNMutableNotificationContent()
        c.title = title; c.body = body; c.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
    }

    /// Ilova qo'lda yopilganda (iOS ba'zan shu signalni beradi)
    func appWillTerminate() {
        let st = Store.shared
        guard st.loggedIn, Sched.inWindow(st.now()) else { return }
        st.addEvent("app_closed")
        notify("Ilova yopildi", "Kuzatuv to'xtadi. Montajchi ilovasini qayta oching.", id: "closed")
    }

    // ---------- serverga yuborish ----------
    func sync() async {
        if syncing { return }
        let st = Store.shared
        guard st.loggedIn else { return }
        syncing = true
        let bgId = UIApplication.shared.beginBackgroundTask(withName: "sync", expirationHandler: nil)
        defer { syncing = false; UIApplication.shared.endBackgroundTask(bgId) }
        var first = true
        for _ in 0..<10 {
            let b = st.batch(1500)
            if b.empty && !first { break }
            guard let data = try? JSONEncoder().encode(SyncBody(points: b.points, beats: b.beats, events: b.events, status: first ? status() : nil)) else { return }
            let r = await Api.call("POST", "/sync", json: data)
            if r.status == 401 {
                lastError = "Kirish bekor qilingan. Qayta kiring."
                st.logoutLocal(); stop()
                NotificationCenter.default.post(name: .loggedOut, object: nil)
                return
            }
            if !r.ok { lastError = r.error; return }
            st.ack(b)
            if first { st.saveSettings(r.body["settings"] as? [String: Any]) }
            first = false
            if b.points.count < 1500 && b.beats.count < 1500 { break }
        }
        lastSync = st.now()
        lastError = nil
    }

    // ---------- CLLocationManagerDelegate ----------
    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        Task { @MainActor in
            if !self.running { self.start() } // «sezilarli o'zgarish» bilan uyg'onganda ish vaqtini tekshiradi
            for l in locations { self.record(l) }
        }
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let a = manager.authorizationStatus, full = manager.accuracyAuthorization == .fullAccuracy
        Task { @MainActor in
            self.auth = a
            self.fullAccuracy = full
            self.refreshServices()
            if self.allowed { self.start() }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in self.refreshServices() }
    }
}

extension Notification.Name {
    static let loggedOut = Notification.Name("montajchi.loggedOut")
}
