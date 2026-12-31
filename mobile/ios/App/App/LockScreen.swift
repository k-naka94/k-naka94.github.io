import ActivityKit
import Capacitor
import CoreLocation
import UIKit

/// The app's side of the Lock Screen yardages: it says which hole you are on, and this keeps the numbers moving.
@objc(LockScreenPlugin)
public class LockScreenPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LockScreenPlugin"
    public let jsName = "LockScreen"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "show", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "example", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hide", returnType: CAPPluginReturnPromise)
    ]
    private var live: LiveYardages?

    override public func load() {
        DispatchQueue.main.async { self.live = LiveYardages() }
    }

    @objc func available(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(self.report()) }
    }

    @objc func show(_ call: CAPPluginCall) {
        guard let hole = hole(in: call) else { return }
        DispatchQueue.main.async {
            self.live?.show(hole)
            call.resolve(self.report())
        }
    }

    @objc func example(_ call: CAPPluginCall) {
        guard let hole = hole(in: call) else { return }
        DispatchQueue.main.async {
            self.live?.example(hole)
            call.resolve()
        }
    }

    private func report() -> [String: Any] {
        ["ok": ActivityAuthorizationInfo().areActivitiesEnabled, "on": live?.isOn ?? false, "why": live?.why ?? ""]
    }

    private func hole(in call: CAPPluginCall) -> Hole? {
        if let text = call.getString("hole"), let hole = try? JSONDecoder().decode(Hole.self, from: Data(text.utf8)) { return hole }
        call.reject("That hole could not be read.")
        return nil
    }

    @objc func hide(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.live?.hide()
            call.resolve()
        }
    }
}

/// Follows you with GPS while a round is on, and puts the distances on the Lock Screen. Everything here runs on the main thread.
final class LiveYardages: NSObject, CLLocationManagerDelegate {
    private let gps = CLLocationManager()
    private var hole: Hole?
    private var activity: Activity<RoundAttributes>?
    private var shown: RoundAttributes.ContentState?
    private var here: [Double]?
    private var resting: CLLocation?
    private var moved = Date()   // when you last went anywhere
    private var asked = Date()   // when the app was last open on a hole
    private var sent = Date.distantPast
    private var waiting = false
    private var clearedRound = "" // you swiped it off the Lock Screen, so it stays off for that round
    private var heartbeat: Timer?
    private var closingJob = UIBackgroundTaskIdentifier.invalid
    private(set) var why = ""    // if it is not showing, the reason, for the settings page

    var isOn: Bool {
        guard let activity = activity else { return false }
        return activity.activityState == .active || activity.activityState == .stale
    }

    override init() {
        super.init()
        gps.delegate = self
        gps.desiredAccuracy = kCLLocationAccuracyBest
        gps.distanceFilter = 3
        gps.activityType = .fitness
        gps.pausesLocationUpdatesAutomatically = false
        for old in Activity<RoundAttributes>.activities { // left over from a round when the app was shut down
            Task { await old.end(nil, dismissalPolicy: .immediate) }
        }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(locking), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(quitting), name: UIApplication.willTerminateNotification, object: nil)
    }

    func show(_ next: Hole) {
        if next.round == clearedRound {
            why = "You swiped it away. Turn this off and on to bring it back"
            return
        }
        guard next.green.count > 2, next.ll.count == 2, next.mid.count == 2 else { return }
        let still = next.still == true
        let allowed = gps.authorizationStatus == .authorizedWhenInUse || gps.authorizationStatus == .authorizedAlways
        if !still && (!allowed || gps.accuracyAuthorization != .fullAccuracy) {
            why = "Turn on Precise Location for Good Lies in Settings"
            return
        }
        if hole?.round != next.round || (hole?.still == true) != still {
            here = nil
            moved = Date()
        }
        hole = next
        asked = Date()
        if still { rest() } else { follow() }
        refresh(again: still)
    }

    /// At the course: GPS keeps running while the phone is locked
    private func follow() {
        gps.allowsBackgroundLocationUpdates = true // started while the app is open, so "While Using the App" is all it ever needs
        gps.startUpdatingLocation()
        if heartbeat == nil {
            heartbeat = Timer.scheduledTimer(withTimeInterval: 120, repeats: true) { [weak self] _ in self?.check() }
        }
    }

    private func rest() {
        heartbeat?.invalidate()
        heartbeat = nil
        gps.stopUpdatingLocation()
        gps.allowsBackgroundLocationUpdates = false
    }

    func hide() {
        clearedRound = ""
        stop()
    }

    /// What it looks like, without going to a course. Already ended, so iOS takes it down by itself.
    func example(_ hole: Hole) {
        guard self.hole == nil, let spot = hole.at else { return }
        let content = ActivityContent(state: state(hole, spot), staleDate: nil)
        guard let sample = try? Activity.request(attributes: RoundAttributes(course: hole.course), content: content) else { return }
        Task { await sample.end(content, dismissalPolicy: .after(Date().addingTimeInterval(80))) }
    }

    private func stop() {
        hole = nil
        shown = nil
        here = nil
        why = ""
        rest()
        guard let old = activity else { return }
        activity = nil
        if closingJob == .invalid { // a few more seconds to take it down, if the phone is locked
            closingJob = UIApplication.shared.beginBackgroundTask { [weak self] in self?.closed() }
        }
        Task {
            await old.end(nil, dismissalPolicy: .immediate)
            DispatchQueue.main.async { self.closed() }
        }
    }

    private func closed() {
        guard closingJob != .invalid else { return }
        UIApplication.shared.endBackgroundTask(closingJob)
        closingJob = .invalid
    }

    /// Sends the numbers if they changed. `again` sends them anyway, which tells the Lock Screen they are still good.
    private func refresh(again: Bool = false) {
        guard let hole = hole, let spot = here ?? hole.at else { return }
        if let activity = activity, activity.activityState == .dismissed || activity.activityState == .ended {
            clearedRound = hole.round
            stop()
            why = "You swiped it away. Turn this off and on to bring it back"
            return
        }
        let now = state(hole, spot)
        if now == shown && !again { return }
        let content = ActivityContent(state: now, staleDate: Date().addingTimeInterval(hole.still == true ? 3600 : 600))
        if let activity = activity {
            Task { await activity.update(content) }
        } else {
            do {
                activity = try Activity.request(attributes: RoundAttributes(course: hole.course), content: content)
                why = ""
            } catch {
                why = "iPhone didn\u{2019}t start it: \(error.localizedDescription)"
                return
            }
        }
        shown = now
        sent = Date()
    }

    private func state(_ hole: Hole, _ spot: [Double]) -> RoundAttributes.ContentState {
        let n = hole.numbers(spot)
        return RoundAttributes.ContentState(hole: hole.hole, par: hole.par, card: hole.card, tee: hole.tee, score: hole.score,
                                            center: n.center, front: n.front, back: n.back, onGreen: n.onGreen, temp: hole.temp, mph: Int(hole.wind.rounded()), way: n.way, turn: n.turn)
    }

    /// Every two minutes: still playing?
    private func check() {
        let now = Date()
        if now.timeIntervalSince(moved) > 75 * 60 || now.timeIntervalSince(asked) > 6 * 3600 { stop() } else { refresh(again: true) }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let hole = hole, hole.still != true, let fix = locations.last, fix.horizontalAccuracy >= 0, fix.horizontalAccuracy <= 40, fix.timestamp.timeIntervalSinceNow > -30 else { return }
        if resting == nil || fix.distance(from: resting!) > 40 {
            resting = fix
            moved = Date()
        }
        let spot = hole.spot(fix.coordinate.latitude, fix.coordinate.longitude)
        if hole.yards(spot, [0, 0]) > 4400 { return stop() } // you have left the course
        here = spot
        if waiting || (activity != nil && UIApplication.shared.applicationState == .active) { return } // nobody can see it while the app is open
        waiting = true
        DispatchQueue.main.asyncAfter(deadline: .now() + max(0, 2 - Date().timeIntervalSince(sent))) { [weak self] in
            self?.waiting = false
            self?.refresh()
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {} // a lost signal is only a pause

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if hole?.still == true { return }
        if manager.authorizationStatus == .denied || manager.authorizationStatus == .restricted { stop() }
    }

    @objc private func locking() {
        refresh()
    }

    @objc private func quitting() {
        let done = DispatchSemaphore(value: 0)
        Task.detached {
            for old in Activity<RoundAttributes>.activities { await old.end(nil, dismissalPolicy: .immediate) }
            done.signal()
        }
        _ = done.wait(timeout: .now() + 2)
    }
}
