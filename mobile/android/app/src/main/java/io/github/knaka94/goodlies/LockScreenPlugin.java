package io.github.knaka94.goodlies;

import android.Manifest;
import android.os.Build;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONException;

/** The app's side of the locked screen yardages: it says which hole you are on, and YardageService keeps the numbers moving. */
@CapacitorPlugin(
    name = "LockScreen",
    permissions = @Permission(alias = LockScreenPlugin.NOTES, strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class LockScreenPlugin extends Plugin {

    static final String NOTES = "notifications";
    private boolean asked;

    @PluginMethod
    public void available(PluginCall call) {
        call.resolve(report());
    }

    private JSObject report() {
        JSObject o = new JSObject();
        o.put("ok", allowed() || canAsk());
        o.put("on", YardageService.showing(getContext()));
        o.put("why", YardageService.why);
        return o;
    }

    @PluginMethod
    public void show(PluginCall call) {
        if (!allowed() && canAsk() && !asked) {
            asked = true;
            requestPermissionForAlias(NOTES, call, "answered");
        } else start(call);
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        if (call.getMethodName().equals("example")) draw(call);
        else start(call);
    }

    @PluginMethod
    public void example(PluginCall call) {
        if (!allowed() && canAsk()) requestPermissionForAlias(NOTES, call, "answered");
        else draw(call);
    }

    private void draw(PluginCall call) {
        try {
            if (allowed()) YardageService.example(getContext(), new Hole(call.getString("hole", "")));
        } catch (JSONException e) {
            call.reject("That hole could not be read.");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void hide(PluginCall call) {
        YardageService.clearedRound = "";
        YardageService.clear(getContext());
        call.resolve();
    }

    private boolean allowed() {
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
    }

    private boolean canAsk() {
        if (Build.VERSION.SDK_INT < 33) return false;
        PermissionState s = getPermissionState(NOTES);
        return s == PermissionState.PROMPT || s == PermissionState.PROMPT_WITH_RATIONALE;
    }

    private void start(PluginCall call) {
        String hole = call.getString("hole");
        if (hole != null && allowed()) {
            try {
                Hole h = new Hole(hole);
                boolean swiped = h.round.equals(YardageService.clearedRound), lost = !h.still && !YardageService.canLocate(getContext());
                YardageService.why = swiped ? YardageService.SWIPED : lost ? "Turn on precise location for Good Lies in Settings" : "";
                if (h.still) YardageService.still(getContext(), h);
                else if (!swiped && !lost) YardageService.follow(getContext(), hole);
            } catch (JSONException e) {
                call.reject("That hole could not be read.");
                return;
            } catch (RuntimeException e) { // Android only allows this while the app is open, and it just closed
                call.reject("Not while the app is closed.");
                return;
            }
        }
        call.resolve(report());
    }
}
