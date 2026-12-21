import Foundation

struct ApiRes {
    let status: Int
    let body: [String: Any]
    var ok: Bool { status >= 200 && status < 300 }
    var error: String { (body["error"] as? String) ?? (status == 0 ? "Internet yo'q yoki server javob bermadi" : "Xato: \(status)") }
}

/// Server bilan gaplashish: /app/api/...
enum Api {
    static func call(_ method: String, _ path: String, _ body: [String: Any]? = nil, base: String? = nil, timeout: TimeInterval = 30) async -> ApiRes {
        await call(method, path, json: body.flatMap { try? JSONSerialization.data(withJSONObject: $0) }, base: base, timeout: timeout)
    }

    static func call(_ method: String, _ path: String, json: Data?, base: String? = nil, timeout: TimeInterval = 30) async -> ApiRes {
        let st = Store.shared
        guard let url = URL(string: (base ?? st.server) + "/app/api" + path) else { return ApiRes(status: 0, body: ["error": "Server manzili noto'g'ri"]) }
        var r = URLRequest(url: url, timeoutInterval: timeout)
        r.httpMethod = method
        r.setValue("application/json", forHTTPHeaderField: "content-type")
        if let t = st.token { r.setValue("Bearer " + t, forHTTPHeaderField: "authorization") }
        if let json { r.httpBody = json }
        do {
            let (data, resp) = try await URLSession.shared.data(for: r)
            let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
            let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
            return ApiRes(status: code, body: obj)
        } catch {
            return ApiRes(status: 0, body: ["error": "Internet yo'q yoki server javob bermadi"])
        }
    }
}
