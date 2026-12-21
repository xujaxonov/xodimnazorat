import Foundation
import Security

struct QPoint: Codable { var ts: Int64; var lat: Double; var lng: Double; var acc: Double; var speed: Double; var mock: Bool? }
struct QBeat: Codable { var ts: Int64; var gps: Bool; var battery: Int }
struct QEvent: Codable { var ts: Int64; var type: String; var note: String? }

private struct Queue: Codable { var points: [QPoint] = []; var beats: [QBeat] = []; var events: [QEvent] = [] }

/// Sozlamalar va oflayn navbat: internet yo'q paytda nuqtalar yo'qolmaydi (diskda saqlanadi).
final class Store {
    static let shared = Store()
    static let defaultServer = "https://usta.185.196.215.134.sslip.io"

    private let d = UserDefaults.standard
    private let lock = NSLock()
    private var q = Queue()
    private let file: URL

    private init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        file = dir.appendingPathComponent("queue.json")
        if let data = try? Data(contentsOf: file), let saved = try? JSONDecoder().decode(Queue.self, from: data) { q = saved }
    }

    // ---------- sozlamalar ----------
    var server: String {
        get { d.string(forKey: "url") ?? Store.defaultServer }
        set { d.set(newValue, forKey: "url") }
    }
    var token: String? {
        get { d.string(forKey: "token") }
        set { d.set(newValue, forKey: "token") }
    }
    var loggedIn: Bool { token != nil }
    var name: String {
        get { d.string(forKey: "name") ?? "" }
        set { d.set(newValue, forKey: "name") }
    }
    /// Server soati - telefon soati (ms)
    var offset: Int64 {
        get { Int64(d.integer(forKey: "offset")) }
        set { d.set(Int(newValue), forKey: "offset") }
    }
    func now() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) + offset }

    var settings: [String: Any] {
        guard let data = d.data(forKey: "settings"), let o = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [:] }
        return o
    }
    func saveSettings(_ s: [String: Any]?) {
        guard let s, let data = try? JSONSerialization.data(withJSONObject: s) else { return }
        d.set(data, forKey: "settings")
        if let sn = (s["server_now"] as? NSNumber)?.int64Value, sn > 0 {
            let off = sn - Int64(Date().timeIntervalSince1970 * 1000)
            offset = abs(off) < 60_000 ? 0 : off
        }
    }

    func int(_ k: String) -> Int64 { Int64(d.integer(forKey: k)) }
    func setInt(_ k: String, _ v: Int64) { d.set(Int(v), forKey: k) }
    func bool(_ k: String, _ def: Bool) -> Bool { d.object(forKey: k) == nil ? def : d.bool(forKey: k) }
    func setBool(_ k: String, _ v: Bool) { d.set(v, forKey: k) }

    /// Qurilma identifikatori: Keychain'da saqlanadi, ilova qayta o'rnatilsa ham o'zgarmaydi.
    var deviceId: String {
        let key = "montajchi.device"
        let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key, kSecReturnData as String: true]
        var out: AnyObject?
        if SecItemCopyMatching(query as CFDictionary, &out) == errSecSuccess, let data = out as? Data, let s = String(data: data, encoding: .utf8) { return s }
        let id = "ios-" + UUID().uuidString
        let add: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrAccount as String: key,
                                  kSecValueData as String: Data(id.utf8), kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock]
        SecItemAdd(add as CFDictionary, nil)
        return id
    }

    func logoutLocal() {
        token = nil
        clearQueue()
    }

    // ---------- navbat ----------
    private func persist() {
        if let data = try? JSONEncoder().encode(q) { try? data.write(to: file, options: .atomic) }
    }
    private func cap() {
        if q.points.count > 20000 { q.points.removeFirst(q.points.count - 20000) }
        if q.beats.count > 6000 { q.beats.removeFirst(q.beats.count - 6000) }
        if q.events.count > 1000 { q.events.removeFirst(q.events.count - 1000) }
    }

    func addPoint(_ p: QPoint) {
        lock.lock(); defer { lock.unlock() }
        q.points.append(p); cap(); persist()
        setInt("lastPointTs", p.ts)
        d.set(p.lat, forKey: "lastLat"); d.set(p.lng, forKey: "lastLng")
    }
    func addBeat(_ b: QBeat) { lock.lock(); defer { lock.unlock() }; q.beats.append(b); cap(); persist() }
    func addEvent(_ type: String, _ note: String? = nil) {
        lock.lock(); defer { lock.unlock() }
        q.events.append(QEvent(ts: now(), type: type, note: note)); cap(); persist()
    }
    var lastPoint: (ts: Int64, lat: Double, lng: Double) { (int("lastPointTs"), d.double(forKey: "lastLat"), d.double(forKey: "lastLng")) }

    var queued: Int { lock.lock(); defer { lock.unlock() }; return q.points.count + q.beats.count + q.events.count }

    struct Batch { var points: [QPoint]; var beats: [QBeat]; var events: [QEvent]; var empty: Bool { points.isEmpty && beats.isEmpty && events.isEmpty } }

    func batch(_ limit: Int) -> Batch {
        lock.lock(); defer { lock.unlock() }
        let old = now() - 3 * 86_400_000 // server 3 kundan eskisini baribir qabul qilmaydi
        q.points.removeAll { $0.ts < old }; q.beats.removeAll { $0.ts < old }; q.events.removeAll { $0.ts < old }
        return Batch(points: Array(q.points.prefix(limit)), beats: Array(q.beats.prefix(limit)), events: Array(q.events.prefix(200)))
    }
    func ack(_ b: Batch) {
        lock.lock(); defer { lock.unlock() }
        q.points.removeFirst(min(b.points.count, q.points.count))
        q.beats.removeFirst(min(b.beats.count, q.beats.count))
        q.events.removeFirst(min(b.events.count, q.events.count))
        persist()
    }
    func clearQueue() { lock.lock(); defer { lock.unlock() }; q = Queue(); persist() }
}
