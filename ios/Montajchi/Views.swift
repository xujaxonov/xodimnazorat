import SwiftUI

extension Color {
    static let ink = Color(red: 0x21 / 255, green: 0x20 / 255, blue: 0x1f / 255)
    static let mute = Color(red: 0x6b / 255, green: 0x69 / 255, blue: 0x64 / 255)
    static let field = Color(red: 0xf2 / 255, green: 0xf1 / 255, blue: 0xee / 255)
    static let taxi = Color(red: 0xfc / 255, green: 0xe0 / 255, blue: 0x00 / 255)
    static let okGreen = Color(red: 0x1f / 255, green: 0x9d / 255, blue: 0x55 / 255)
    static let alarm = Color(red: 0xd9 / 255, green: 0x2d / 255, blue: 0x20 / 255)
}

struct PrimaryButton: ButtonStyle {
    var color: Color = .taxi, text: Color = .ink
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 17, weight: .bold))
            .frame(maxWidth: .infinity, minHeight: 54)
            .background(color.opacity(configuration.isPressed ? 0.8 : 1))
            .foregroundColor(text)
            .clipShape(Capsule())
    }
}

struct PillButton: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 15, weight: .semibold))
            .padding(.horizontal, 16).frame(minHeight: 44)
            .background(Color.field.opacity(configuration.isPressed ? 0.6 : 1))
            .foregroundColor(.ink)
            .clipShape(Capsule())
    }
}

struct FieldStyle: ViewModifier {
    func body(content: Content) -> some View {
        content.font(.system(size: 17)).padding(.horizontal, 16).frame(minHeight: 52)
            .background(Color.field).clipShape(RoundedRectangle(cornerRadius: 14))
    }
}

struct RootView: View {
    @EnvironmentObject var model: AppModel
    var body: some View {
        Group {
            switch model.screen {
            case .loading: ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
            case .login: LoginView()
            case .consent: ConsentView()
            case .ready: ReadyView()
            case .main: MainView()
            }
        }
        .background(Color.white.ignoresSafeArea())
    }
}

// ---------- kirish ----------
struct LoginView: View {
    @EnvironmentObject var model: AppModel
    @State private var url = Store.shared.server
    @State private var login = ""
    @State private var password = ""
    @State private var editUrl = false
    @State private var err = ""
    @State private var busy = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Image(systemName: "mappin.circle.fill").font(.system(size: 52)).symbolRenderingMode(.palette).foregroundStyle(Color.ink, Color.taxi).padding(.top, 40)
                Text("Montajchi").font(.system(size: 32, weight: .heavy))
                Text("Kompaniya bergan login va parol bilan kiring.").foregroundColor(.mute)
                if editUrl {
                    Text("Server manzili").font(.footnote.weight(.semibold)).padding(.top, 6)
                    TextField("https://...", text: $url).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled().modifier(FieldStyle())
                }
                Text("Login").font(.footnote.weight(.semibold)).padding(.top, 6)
                TextField("", text: $login).textInputAutocapitalization(.never).autocorrectionDisabled().textContentType(.username).modifier(FieldStyle())
                Text("Parol").font(.footnote.weight(.semibold))
                SecureField("", text: $password).keyboardType(.numberPad).textContentType(.password).modifier(FieldStyle())
                if !err.isEmpty { Text(err).foregroundColor(.alarm).font(.callout) }
                Button {
                    Task {
                        busy = true; err = ""
                        if let e = await model.login(url: url, login: login.trimmingCharacters(in: .whitespaces), password: password) { err = e }
                        busy = false
                    }
                } label: { if busy { ProgressView() } else { Text("Kirish") } }
                .buttonStyle(PrimaryButton()).disabled(busy || login.isEmpty || password.isEmpty).padding(.top, 8)
                if !editUrl {
                    Button("Server: \(url) — o'zgartirish") { editUrl = true }.font(.footnote).foregroundColor(.mute)
                }
                Text("Bitta login faqat bitta telefonda ishlaydi. Yangi telefondan kirilsa, rahbar tasdiqlashi kerak.")
                    .font(.footnote).foregroundColor(.mute).padding(.top, 12)
            }.padding(20)
        }
    }
}

// ---------- rozilik ----------
struct ConsentView: View {
    @EnvironmentObject var model: AppModel
    @State private var ok = false
    @State private var err = ""
    @State private var confirmOut = false

    var body: some View {
        let s = model.settings
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text("Rozilik").font(.system(size: 30, weight: .heavy)).padding(.top, 20)
                Text("«Shaxsga doir ma'lumotlar to'g'risida»gi Qonun (O'RQ-547) bo'yicha").font(.footnote).foregroundColor(.mute)
                VStack(alignment: .leading, spacing: 10) {
                    Text("Men, **\(model.workerName)**, ish beruvchim tomonidan quyidagi ma'lumotlarim yig'ilishiga roziman:")
                    Text("• **Telefon joylashuvi (GPS)** — faqat ish kunlari, ish vaqtida (\(Sched.daysText(s)), \(s["work_start"] as? String ?? "09:00")–\(s["work_end"] as? String ?? "18:00")). Ish vaqtidan tashqari joylashuv yuborilmaydi.")
                    Text("• GPS yoqilgan yoki o'chirilganligi, batareya darajasi, telefon modeli.")
                    Text("**Maqsad:** ish vaqtida qayerda bo'lganim va qancha vaqt turganimni hisobga olish. Men ilovada hech narsa bosmayman, u fonda o'zi ishlaydi.")
                    Text("Ma'lumotlarni faqat kompaniya rahbariyati ko'radi, uchinchi shaxslarga berilmaydi. Ish vaqtida GPS'ni o'chirsam, bu rahbarga darhol ma'lum bo'ladi.")
                    Text("Men o'z ma'lumotlarim bilan tanishish va rozilikni yozma ariza bilan qaytarib olish huquqiga egaman.")
                }
                .font(.callout).padding(16).background(Color.field).clipShape(RoundedRectangle(cornerRadius: 16))
                Toggle("O'qidim va roziman", isOn: $ok).font(.body.weight(.semibold)).tint(.okGreen)
                if !err.isEmpty { Text(err).foregroundColor(.alarm) }
                Button("Davom etish") { Task { if let e = await model.consent() { err = e } } }
                    .buttonStyle(PrimaryButton()).disabled(!ok).opacity(ok ? 1 : 0.5)
                Button("Chiqish") { confirmOut = true }.buttonStyle(PillButton()).frame(maxWidth: .infinity)
            }.padding(20)
        }
        .alert("Ilovadan chiqasizmi?", isPresented: $confirmOut) {
            Button("Chiqish", role: .destructive) { Task { await model.logout() } }
            Button("Bekor", role: .cancel) {}
        }
    }
}

// ---------- telefon tayyormi ----------
struct ReadyView: View {
    @EnvironmentObject var model: AppModel
    @EnvironmentObject var t: Tracker

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("Telefon tayyormi?").font(.system(size: 30, weight: .heavy)).padding(.top, 20)
                Text("Hamma qator yashil bo'lsin. Aks holda iPhone ilovani to'xtatib qo'yadi va kuzatuv uzilib qoladi. Bir marta sozlansa, keyin hech narsa qilish shart emas.")
                    .foregroundColor(.mute)
                VStack(spacing: 0) {
                    row(t.servicesOn, "Joylashuv xizmati yoqilgan", "Sozlamalar → Maxfiylik → Joylashuv xizmatlari") { t.openSettings() }
                    row(t.allowed, "Joylashuvga ruxsat", "«Ruxsat berish» ni bosing") { t.requestLocation() }
                    row(t.always, "«Har doim» ruxsati", "Joylashuv → «Har doim» ni tanlang") { t.requestLocation() }
                    row(t.fullAccuracy, "Aniq joylashuv", "Joylashuv → «Aniq joylashuv» yoqilsin") { t.openSettings() }
                    row(t.notifOK, "Bildirishnomalar", "GPS o'chsa ogohlantirish uchun") { Task { await t.requestNotif() } }
                    row(t.bgRefresh, "Fonda yangilash", "Sozlamalar → Montajchi → Fonda yangilash") { t.openSettings() }
                    row(!t.lowPower, "Quvvat tejash rejimi o'chiq", "Yoqilgan bo'lsa kuzatuv sekinlashadi (majburiy emas)", warnOnly: true) { t.openSettings() }
                }
                Text("Muhim: ilovani ilovalar ro'yxatidan **surib yopmang**. Yopib qo'ysangiz kuzatuv to'xtaydi va rahbarga «signal yo'q» deb ko'rinadi.")
                    .font(.callout).padding(14).background(Color.taxi.opacity(0.25)).clipShape(RoundedRectangle(cornerRadius: 14))
                Button(t.ready ? "Tayyor — davom etish" : "Keyinroq sozlayman") {
                    t.start(); Task { await t.sync() }
                    model.screen = .main
                }.buttonStyle(PrimaryButton()).padding(.top, 6)
                Text("Telefon: \(Tracker.model) · ilova \(Tracker.version)").font(.footnote).foregroundColor(.mute)
            }.padding(20)
        }
        .onAppear { t.refreshServices(); Task { await t.refreshNotif() } }
    }

    @ViewBuilder
    private func row(_ ok: Bool, _ title: String, _ hint: String, warnOnly: Bool = false, fix: @escaping () -> Void) -> some View {
        HStack(spacing: 12) {
            Image(systemName: ok ? "checkmark.circle.fill" : (warnOnly ? "exclamationmark.circle.fill" : "xmark.circle.fill"))
                .font(.system(size: 24)).foregroundColor(ok ? .okGreen : (warnOnly ? .orange : .alarm))
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.body.weight(.semibold))
                if !ok { Text(hint).font(.footnote).foregroundColor(.mute) }
            }
            Spacer()
            if !ok { Button("Sozlash", action: fix).buttonStyle(PillButton()) }
        }
        .padding(.vertical, 12)
        .overlay(Rectangle().frame(height: 1).foregroundColor(Color.field), alignment: .top)
    }
}

// ---------- asosiy: usta hech narsa bosmaydi ----------
struct MainView: View {
    @EnvironmentObject var model: AppModel
    @EnvironmentObject var t: Tracker
    @State private var confirmOut = false
    private let timer = Timer.publish(every: 30, on: .main, in: .common).autoconnect()

    var body: some View {
        let s = model.settings
        let inWin = Sched.inWindow(Store.shared.now())
        let state: (String, String, Color) = !inWin
            ? ("Ish vaqti emas", "Kuzatuv \(Sched.daysText(s)) kunlari \(s["work_start"] as? String ?? "09:00") da o'zi yoqiladi. Hech narsa qilish shart emas.", Color(white: 0.75))
            : !t.gpsOn ? ("GPS o'chiq!", "Darhol yoqing — rahbarga xabar ketdi.", .alarm)
            : !t.running ? ("Kuzatuv ishlamayapti", "Telefon sozlamalarini tuzating.", .alarm)
            : ("Kuzatuv yoqilgan", "Ilova fonda o'zi ishlaydi, \(s["work_end"] as? String ?? "18:00") da o'chadi. Ilovani surib yopmang.", .okGreen)
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(model.workerName).font(.system(size: 20, weight: .bold))
                    Text("Ish vaqti \(Sched.daysText(s)), \(s["work_start"] as? String ?? "09:00")–\(s["work_end"] as? String ?? "18:00")").font(.footnote).foregroundColor(.mute)
                }.padding(.horizontal, 20).padding(.top, 16)

                VStack(spacing: 14) {
                    ZStack {
                        Circle().fill(state.2.opacity(0.15)).frame(width: 150, height: 150)
                        Circle().fill(state.2).frame(width: 92, height: 92)
                    }.padding(.top, 34)
                    Text(state.0).font(.system(size: 30, weight: .heavy)).foregroundColor(state.2 == .alarm ? .alarm : .ink)
                    Text(state.1).multilineTextAlignment(.center).foregroundColor(.mute).padding(.horizontal, 30)
                    if inWin && !t.gpsOn {
                        Button("Sozlamalarni ochish") { t.openSettings() }.buttonStyle(PrimaryButton(color: .alarm, text: .white)).padding(.horizontal, 20)
                    }
                }.frame(maxWidth: .infinity).padding(.bottom, 26)

                if !t.ready {
                    HStack {
                        Text("Telefon to'liq sozlanmagan — kuzatuv uzilishi mumkin.").font(.callout.weight(.semibold))
                        Spacer()
                        Button("Tuzatish") { model.screen = .ready }.buttonStyle(PillButton())
                    }.padding(14).background(Color.taxi.opacity(0.3)).clipShape(RoundedRectangle(cornerRadius: 14)).padding(.horizontal, 20)
                }

                if inWin {
                    HStack(spacing: 10) {
                        stat(String(describing: model.today["km"] ?? "0").replacingOccurrences(of: ".", with: ","), "km bugun")
                        stat((model.today["first"] as? NSNumber).map { Sched.hhmm($0.int64Value) } ?? "—", "kuzatuv boshlandi")
                    }.padding(.horizontal, 20).padding(.top, 14)
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text(syncText).font(.footnote).foregroundColor(t.lastError != nil && Store.shared.queued > 30 ? .alarm : .mute)
                    HStack(spacing: 8) {
                        Button("Yangilash") { Task { await t.sync(); await model.refresh() } }.buttonStyle(PillButton())
                        Button("Sozlamalar") { model.screen = .ready }.buttonStyle(PillButton())
                        Button("Chiqish") { confirmOut = true }.buttonStyle(PillButton())
                    }
                }.padding(20).padding(.top, 10)
            }
        }
        .refreshable { await t.sync(); await model.refresh() }
        .onReceive(timer) { _ in Task { await model.refresh() } }
        .alert("Ilovadan chiqasizmi?", isPresented: $confirmOut) {
            Button("Chiqish", role: .destructive) { Task { await model.logout() } }
            Button("Bekor", role: .cancel) {}
        } message: { Text("Chiqsangiz kuzatuv to'xtaydi va rahbarga ko'rinadi.") }
    }

    private var syncText: String {
        let q = Store.shared.queued
        if t.lastError != nil && q > 30 { return "Internet yo'q: ma'lumot telefonda saqlanmoqda (\(q)). Internet ulanganda o'zi yuboriladi." }
        let base = t.lastSync > 0 ? "Yuborildi \(Sched.hhmm(t.lastSync))" : "Hali yuborilmadi"
        return base + (q > 0 ? " · navbatda \(q)" : "")
    }

    private func stat(_ v: String, _ l: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(v).font(.system(size: 22, weight: .heavy)).monospacedDigit()
            Text(l).font(.footnote).foregroundColor(.mute)
        }.frame(maxWidth: .infinity, alignment: .leading).padding(14).background(Color.field).clipShape(RoundedRectangle(cornerRadius: 14))
    }
}
