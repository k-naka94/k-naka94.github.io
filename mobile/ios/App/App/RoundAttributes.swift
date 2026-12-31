import ActivityKit

/// What the Lock Screen shows. The app fills it in and Live/ draws it, so both are built with this file.
struct RoundAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var hole: Int
        var par: Int
        var card: Int // the scorecard yardage for your tees. It never moves
        var tee: String
        var score: String
        var center: Int // yards with wind, air and slope already in, or plain feet once you are on the green
        var front: Int
        var back: Int
        var onGreen: Bool
        var temp: Int
        var mph: Int
        var way: String // into you, helping or across
        var turn: Int   // which way it blows on this shot, in degrees clockwise from the green
    }

    var course: String
}
