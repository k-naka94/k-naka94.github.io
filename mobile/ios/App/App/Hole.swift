import Foundation

/// The hole you are playing, sent over by the app when it opens. The web part of the app sleeps while the phone is
/// locked, so the distances are worked out here instead, with the same math as core.js. If that changes, change this.
struct Hole: Codable {
    var round: String
    var course: String
    var hole: Int
    var par: Int
    var card: Int
    var tee: String
    var score: String
    var ll: [Double]      // the course's latitude and longitude, which every point below is measured from, in meters
    var green: [[Double]] // its outline
    var mid: [Double]
    var at: [Double]?     // where the app last saw you
    var air: Double       // how far the ball carries in this air, against a normal Boise day
    var wind: Double      // mph
    var tail: Double?     // how much a mile an hour behind you helps, as a share of the shot. It depends on how far you hit it
    var from: Double      // where it blows from, in degrees
    var temp: Int
    var still: Bool?      // no GPS to follow: couch mode, or a round from the mat
    var hills: Hills?     // the ground around the hole, for slope

    /// Heights on a grid, in quarter feet, two letters a square, the first row furthest south.
    struct Hills: Codable {
        var x: Double
        var y: Double
        var s: Double
        var w: Int
        var h: Int
        var d: String

        func feet(_ p: [Double]) -> Double {
            let v = Array(d.utf8)
            guard w > 1, h > 1, v.count >= w * h * 2 else { return 0 }
            let a = min(max((p[0] - x) / s, 0), Double(w) - 1.001), b = min(max((p[1] - y) / s, 0), Double(h) - 1.001)
            let i = Int(a), j = Int(b), f = a - Double(i), g = b - Double(j)
            let at = { (i: Int, j: Int) -> Double in
                let n = (j * w + i) * 2
                return Double((Int(v[n]) - 35) * 90 + Int(v[n + 1]) - 35) / 4
            }
            return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g
        }
    }

    struct Numbers: Equatable {
        var center: Int
        var front: Int
        var back: Int
        var onGreen: Bool
        var wind: String
        var way: String
        var turn: Int
    }

    private static let yard = 1.0936133, rad = Double.pi / 180, earth = 6378137.0

    func spot(_ latitude: Double, _ longitude: Double) -> [Double] {
        let k = cos(ll[0] * Hole.rad)
        let north = { (a: Double) -> Double in log(tan(Double.pi / 4 + a * Hole.rad / 2)) * Hole.earth * k }
        return [(longitude - ll[1]) * Hole.rad * Hole.earth * k, north(latitude) - north(ll[0])]
    }

    func numbers(_ p: [Double]) -> Numbers {
        let d = yards(p, mid), b = bearing(p, mid), on = inside(p)
        var hits: [Double] = [] // where your line to the middle crosses the edge of the green
        let dx = mid[0] - p[0], dy = mid[1] - p[1]
        for (i, a) in green.enumerated() {
            let c = green[(i + 1) % green.count], ex = c[0] - a[0], ey = c[1] - a[1]
            let den = dx * ey - dy * ex
            if den == 0 { continue }
            let s = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den
            let u = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / den
            if u >= 0 && u <= 1 && s > 0 { hits.append(s) }
        }
        let front = hits.count > 1 ? d * hits.min()! : max(0, d - 12)
        let back = hits.isEmpty ? d + 12 : d * hits.max()!
        let head = wind * cos((from - b) * Hole.rad)
        let carry = air * (head > 0 ? 1 - 0.0068 * head : 1 - (tail ?? 0.0055) * head)
        let up = hills.map { ($0.feet(mid) - $0.feet(p)) / 3 } ?? 0 // a yard up plays a yard longer
        let plays = { (x: Double) -> Int in max(1, Int((x / carry + up).rounded())) }
        let way = head > wind * 0.5 ? "into you" : head < -wind * 0.5 ? "helping" : "across"
        return Numbers(center: on ? Int((d * 3).rounded()) : plays(d), front: plays(front), back: plays(back), onGreen: on,
                       wind: wind < 3 ? "Calm" : "\(Int(wind.rounded())) mph \(way)", way: wind < 3 ? "" : way,
                       turn: Int(((from + 180 - b + 720).truncatingRemainder(dividingBy: 360) / 15).rounded()) * 15 % 360) // in steps, so a few feet never redraws it
    }

    func yards(_ a: [Double], _ b: [Double]) -> Double {
        hypot(a[0] - b[0], a[1] - b[1]) * Hole.yard
    }

    private func bearing(_ a: [Double], _ b: [Double]) -> Double {
        (atan2(b[0] - a[0], b[1] - a[1]) / Hole.rad + 360).truncatingRemainder(dividingBy: 360)
    }

    private func inside(_ p: [Double]) -> Bool {
        var r = false
        for (i, a) in green.enumerated() {
            let b = green[(i + 1) % green.count]
            if (a[1] > p[1]) != (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] { r.toggle() }
        }
        return r
    }
}
