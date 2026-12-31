import ActivityKit
import SwiftUI
import WidgetKit

private let gold = Color(red: 0.90, green: 0.75, blue: 0.42)
private let quiet = Color.white.opacity(0.68)

@main
struct GoodLiesLive: WidgetBundle {
    var body: some Widget {
        RoundLive()
    }
}

/// The yardages on the Lock Screen, and in the Dynamic Island on the iPhones that have one
struct RoundLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RoundAttributes.self) { context in
            OnLockScreen(course: context.attributes.course, now: context.state, old: context.isStale)
                .activityBackgroundTint(Color(red: 0.035, green: 0.07, blue: 0.05).opacity(0.86))
                .activitySystemActionForegroundColor(Color.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Place(now: context.state).padding(.leading, 6)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Edges(now: context.state, old: context.isStale).padding(.trailing, 6)
                }
                DynamicIslandExpandedRegion(.center) {
                    Middle(now: context.state, old: context.isStale, size: 54)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Around(now: context.state, old: context.isStale)
                }
            } compactLeading: {
                HStack(spacing: 4) {
                    Image(systemName: "flag.fill").font(.system(size: 11))
                    Text(String(context.state.hole)).font(.system(size: 15, weight: .semibold))
                }
                .foregroundColor(gold)
                .accessibilityLabel("Hole \(context.state.hole)")
            } compactTrailing: {
                Text(context.isStale ? "–" : String(context.state.center))
                    .font(.system(size: 16, weight: .semibold))
                    .monospacedDigit()
                    .accessibilityLabel("\(context.state.center) \(context.state.onGreen ? "feet" : "yards") to the center")
            } minimal: {
                Text(context.isStale ? "–" : String(context.state.center))
                    .font(.system(size: 13, weight: .semibold))
                    .monospacedDigit()
                    .minimumScaleFactor(0.7)
            }
            .keylineTint(gold)
        }
    }
}

struct OnLockScreen: View {
    let course: String
    let now: RoundAttributes.ContentState
    let old: Bool

    var body: some View {
        VStack(spacing: 3) {
            HStack(alignment: .center, spacing: 0) {
                Place(now: now).frame(width: 84, alignment: .leading)
                Middle(now: now, old: old, size: 72).frame(maxWidth: .infinity)
                Edges(now: now, old: old).frame(width: 84, alignment: .trailing)
            }
            Around(now: now, old: old)
        }
        .padding(.horizontal, 18)
        .padding(.top, 8)
        .padding(.bottom, 10)
        .accessibilityElement(children: .combine)
    }
}

/// Which hole, and how it is going
struct Place: View {
    let now: RoundAttributes.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(String(now.hole)).font(.system(size: 38, weight: .semibold)).foregroundColor(gold)
            Text("Par \(now.par)").font(.system(size: 14, weight: .medium)).foregroundColor(.white)
            Text(now.score == "E" ? "Even" : now.score).font(.system(size: 14, weight: .medium)).foregroundColor(quiet)
        }
        .monospacedDigit()
        .lineLimit(1)
    }
}

/// The one number to read from the seat of a cart
struct Middle: View {
    let now: RoundAttributes.ContentState
    let old: Bool
    let size: CGFloat

    var body: some View {
        VStack(spacing: -4) {
            Text(String(now.center)).font(.system(size: size, weight: .semibold)).monospacedDigit().foregroundColor(.white)
            Text(now.onGreen ? "feet to center" : "to center").font(.system(size: 14, weight: .medium)).foregroundColor(quiet)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .opacity(old ? 0.35 : 1)
    }
}

struct Edges: View {
    let now: RoundAttributes.ContentState
    let old: Bool

    var body: some View {
        VStack(alignment: .trailing, spacing: 6) {
            if !now.onGreen {
                side("Back", now.back)
                side("Front", now.front)
            }
        }
        .lineLimit(1)
        .opacity(old ? 0.35 : 1)
    }

    private func side(_ name: String, _ yards: Int) -> some View {
        VStack(alignment: .trailing, spacing: -2) {
            Text(String(yards)).font(.system(size: 27, weight: .semibold)).monospacedDigit().foregroundColor(.white)
            Text(name).font(.system(size: 12, weight: .medium)).foregroundColor(quiet)
        }
    }
}

/// The scorecard yardage, the wind and the temperature, in color so one look is enough. Or a nudge if the numbers have stopped moving
struct Around: View {
    let now: RoundAttributes.ContentState
    let old: Bool

    var body: some View {
        if old {
            Text("Open Good Lies for new yardages").font(.system(size: 15, weight: .medium)).foregroundColor(quiet).frame(maxWidth: .infinity)
        } else {
            HStack(spacing: 0) {
                Text("\(now.tee.isEmpty ? "" : now.tee + " ")\(now.card)")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(quiet)
                    .frame(width: 84, alignment: .leading)
                HStack(spacing: 6) {
                    Sock(mph: now.mph, turn: now.turn)
                    if now.mph < 3 {
                        Text("Calm").font(.system(size: 18, weight: .semibold)).foregroundColor(ink(Double(now.mph), windInks))
                    } else {
                        Text("\(now.mph)").font(.system(size: 21, weight: .semibold)).foregroundColor(ink(Double(now.mph), windInks))
                        Text("mph \(now.way)").font(.system(size: 14, weight: .medium)).foregroundColor(.white)
                    }
                }
                .frame(maxWidth: .infinity)
                Text("\(now.temp)°")
                    .font(.system(size: 21, weight: .semibold))
                    .foregroundColor(ink(Double(now.temp), tempInks))
                    .frame(width: 52, alignment: .trailing)
            }
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .frame(height: 30)
        }
    }
}

/// The app's windsock, seen from above and turned the way the wind blows on this shot. Up is toward the green.
struct Sock: View {
    let mph: Int
    let turn: Int

    private var long: CGFloat { 0.55 + 0.45 * CGFloat(min(Double(mph) / 18, 1).squareRoot()) }

    var body: some View {
        ZStack {
            Band(from: 0, to: 1, long: long).fill(amber)
            Band(from: 0.2, to: 0.4, long: long).fill(cream)
            Band(from: 0.6, to: 0.8, long: long).fill(cream)
            Band(from: 0, to: 1, long: long).fill(LinearGradient(
                gradient: Gradient(colors: [Color.white.opacity(0.4), Color.white.opacity(0), Color.black.opacity(0.32)]),
                startPoint: .leading, endPoint: .trailing))
            Band(from: 0, to: 0.05, long: long).fill(Color.white)
        }
        .frame(width: 34, height: 34)
        .rotationEffect(.degrees(Double(turn)))
        .accessibilityHidden(true)
    }
}

/// One stripe of the sock: wide at the mouth, narrow at the tail
struct Band: Shape {
    let from: CGFloat
    let to: CGFloat
    let long: CGFloat

    func path(in rect: CGRect) -> Path {
        let length = rect.height * long, bottom = rect.midY + length / 2
        let half: (CGFloat) -> CGFloat = { rect.width * 0.2 * (1 - 0.5 * $0) }
        var p = Path()
        p.move(to: CGPoint(x: rect.midX - half(from), y: bottom - length * from))
        p.addLine(to: CGPoint(x: rect.midX - half(to), y: bottom - length * to))
        p.addLine(to: CGPoint(x: rect.midX + half(to), y: bottom - length * to))
        p.addLine(to: CGPoint(x: rect.midX + half(from), y: bottom - length * from))
        p.closeSubpath()
        return p
    }
}

private let amber = Color(red: 0.93, green: 0.69, blue: 0.25), cream = Color(red: 0.98, green: 0.96, blue: 0.91)

/// The same colors as the app: cold blue to hot orange, and a light breeze to a strong wind
private let tempInks: [[Double]] = [[30, 126, 194, 255], [48, 160, 220, 246], [64, 190, 236, 206], [76, 246, 220, 138], [88, 255, 178, 92], [100, 255, 132, 84]]
private let windInks: [[Double]] = [[3, 224, 234, 229], [6, 147, 219, 172], [11, 244, 214, 132], [17, 255, 168, 88], [25, 255, 122, 92]]

private func ink(_ value: Double, _ stops: [[Double]]) -> Color {
    var i = 1
    while i < stops.count - 1 && value > stops[i][0] { i += 1 }
    let a = stops[i - 1], b = stops[i], k = min(max((value - a[0]) / (b[0] - a[0]), 0), 1)
    let mix: (Int) -> Double = { (a[$0] + (b[$0] - a[$0]) * k) / 255 }
    return Color(red: mix(1), green: mix(2), blue: mix(3))
}
