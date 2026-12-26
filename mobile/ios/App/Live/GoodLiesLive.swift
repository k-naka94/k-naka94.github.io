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
        VStack(spacing: 6) {
            HStack(alignment: .center, spacing: 0) {
                Place(now: now).frame(width: 84, alignment: .leading)
                Middle(now: now, old: old, size: 74).frame(maxWidth: .infinity)
                Edges(now: now, old: old).frame(width: 84, alignment: .trailing)
            }
            Around(now: now, old: old)
        }
        .padding(.horizontal, 18)
        .padding(.top, 10)
        .padding(.bottom, 13)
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

/// The scorecard yardage and the weather, or a nudge if the numbers have stopped moving
struct Around: View {
    let now: RoundAttributes.ContentState
    let old: Bool

    var body: some View {
        Text(old ? "Open Good Lies for new yardages" : "\(now.tee.isEmpty ? "" : now.tee + " ")\(now.card)   \(now.temp)°   \(now.wind)")
            .font(.system(size: 13, weight: .medium))
            .monospacedDigit()
            .foregroundColor(quiet)
            .lineLimit(1)
            .minimumScaleFactor(0.8)
            .frame(maxWidth: .infinity)
    }
}
