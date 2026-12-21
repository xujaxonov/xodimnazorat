import Foundation

/// Ish vaqti jadvali: kuzatuv faqat ish kunlari, ish vaqti oralig'ida (server vaqt mintaqasi, odatda UTC+5).
enum Sched {
    static let MIN: Int64 = 60_000, DAY: Int64 = 86_400_000
    /// Ish boshlanishidan oldin va tugagandan keyin qo'shimcha daqiqalar (server ham shuni qabul qiladi)
    static let BEFORE: Int64 = 10, AFTER: Int64 = 2

    static func hm(_ s: Any?, _ def: Int64) -> Int64 {
        guard let s = s as? String else { return def }
        let p = s.split(separator: ":").compactMap { Int64($0) }
        return p.count == 2 ? p[0] * 60 + p[1] : def
    }
    private static func tz(_ s: [String: Any]) -> Int64 { ((s["tz"] as? NSNumber)?.int64Value ?? 300) * MIN }
    private static func floorDiv(_ a: Int64, _ b: Int64) -> Int64 { a >= 0 ? a / b : (a - b + 1) / b }

    private static func workday(_ s: [String: Any], _ dow: Int64) -> Bool {
        let days = (s["work_days"] as? String) ?? "1,2,3,4,5,6"
        return days.split(separator: ",").contains { $0.trimmingCharacters(in: .whitespaces) == String(dow) }
    }

    /// Hozir kuzatuv oynasidami?
    static func inWindow(_ now: Int64) -> Bool {
        let s = Store.shared.settings
        let local = now + tz(s)
        let dayIdx = floorDiv(local, DAY)
        let dow = (dayIdx + 4) % 7 // 1970-01-01 payshanba
        if !workday(s, dow) { return false }
        let m = (local - dayIdx * DAY) / MIN
        let a = hm(s["work_start"], 540) - BEFORE, b = hm(s["work_end"], 1080) + AFTER
        return m >= a && m < b
    }

    /// Keyingi oyna boshlanishi (server vaqti, ms)
    static func nextStart(_ now: Int64) -> Int64 {
        let s = Store.shared.settings
        let z = tz(s), local = now + z
        let d0 = floorDiv(local, DAY) * DAY
        let a = hm(s["work_start"], 540) - BEFORE
        for i in 0..<9 {
            let day = d0 + Int64(i) * DAY
            let dow = (day / DAY + 4) % 7
            let t = day + a * MIN
            if workday(s, dow) && t > local { return t - z }
        }
        return now + DAY
    }

    static func hhmm(_ ts: Int64) -> String {
        let f = DateFormatter()
        f.dateFormat = "HH:mm"
        f.timeZone = TimeZone(secondsFromGMT: Int(tz(Store.shared.settings) / 1000))
        return f.string(from: Date(timeIntervalSince1970: Double(ts) / 1000))
    }

    static func daysText(_ s: [String: Any]) -> String {
        let d = (s["work_days"] as? String) ?? "1,2,3,4,5,6"
        if d == "1,2,3,4,5,6" { return "Du–Sha" }
        if d == "1,2,3,4,5" { return "Du–Ju" }
        let n = ["Ya", "Du", "Se", "Cho", "Pa", "Ju", "Sha"]
        return d.split(separator: ",").compactMap { Int($0) }.filter { $0 >= 0 && $0 < 7 }.map { n[$0] }.joined(separator: ", ")
    }
}
