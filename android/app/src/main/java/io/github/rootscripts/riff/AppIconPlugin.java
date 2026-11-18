package io.github.rootscripts.riff;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {
    private static final String TAG = "AppIconPlugin";

    private static final String[] ALIAS_NAMES = new String[] {
        "MainActivityDefault",
        "MainActivity02Editor",
        "MainActivityGTA",
        "MainActivity03Orbit",
        "MainActivity04Vinyl",
        "MainActivity06Cosmos",
        "MainActivity07Aurora",
        "MainActivity08Sunset",
        "MainActivity09Amethyst",
        "MainActivity10Y2kDisc",
        "MainActivity11Cassette",
        "MainActivity12Invincible",
        "MainActivity13Blueprint",
        "MainActivity14Galaxy",
        "MainActivity15Opal",
        "MainActivity16Chrome",
        "MainActivity17Eclipse",
        "MainActivity18Nebula",
        "MainActivity19Horizon",
        "MainActivity20Halloween"
    };

    private String resolveAlias(String icon) {
        if (icon == null || icon.isEmpty()) return "MainActivityDefault";
        String s = icon.toLowerCase().trim();
        if (s.contains("gta")) return "MainActivityGTA";
        if (s.contains("02") || s.contains("editor")) return "MainActivity02Editor";
        if (s.contains("03") || s.contains("orbit")) return "MainActivity03Orbit";
        if (s.contains("04") || s.contains("vinyl")) return "MainActivity04Vinyl";
        if (s.contains("06") || s.contains("cosmos")) return "MainActivity06Cosmos";
        if (s.contains("07") || s.contains("aurora")) return "MainActivity07Aurora";
        if (s.contains("08") || s.contains("sunset")) return "MainActivity08Sunset";
        if (s.contains("09") || s.contains("amethyst")) return "MainActivity09Amethyst";
        if (s.contains("10") || s.contains("y2k") || s.contains("disc")) return "MainActivity10Y2kDisc";
        if (s.contains("11") || s.contains("cassette")) return "MainActivity11Cassette";
        if (s.contains("12") || s.contains("invincible")) return "MainActivity12Invincible";
        if (s.contains("13") || s.contains("blueprint")) return "MainActivity13Blueprint";
        if (s.contains("14") || s.contains("galaxy")) return "MainActivity14Galaxy";
        if (s.contains("15") || s.contains("opal")) return "MainActivity15Opal";
        if (s.contains("16") || s.contains("chrome")) return "MainActivity16Chrome";
        if (s.contains("17") || s.contains("eclipse")) return "MainActivity17Eclipse";
        if (s.contains("18") || s.contains("nebula")) return "MainActivity18Nebula";
        if (s.contains("19") || s.contains("horizon")) return "MainActivity19Horizon";
        if (s.contains("20") || s.contains("halloween")) return "MainActivity20Halloween";
        return "MainActivityDefault";
    }

    @PluginMethod
    public void setAppIcon(PluginCall call) {
        String icon = call.getString("icon", "default");
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        String pkg = context.getPackageName();

        String targetAlias = resolveAlias(icon);
        Log.d(TAG, "Setting app icon to: " + targetAlias + " from request: " + icon);

        try {
            ComponentName targetComp = new ComponentName(pkg, pkg + "." + targetAlias);

            for (String alias : ALIAS_NAMES) {
                ComponentName comp = new ComponentName(pkg, pkg + "." + alias);
                boolean enable = alias.equals(targetAlias);
                int newState = enable ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                                      : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
                try {
                    int currentState = pm.getComponentEnabledSetting(comp);
                    if (currentState != newState) {
                        pm.setComponentEnabledSetting(comp, newState, PackageManager.DONT_KILL_APP);
                        Log.d(TAG, "Alias " + alias + " set to " + (enable ? "ENABLED" : "DISABLED"));
                    }
                } catch (Exception e) {
                    Log.w(TAG, "Failed to set state for " + alias, e);
                }
            }
            call.resolve();

            // Automatically restart the app to immediately apply launcher icon change
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                try {
                    Intent intent = pm.getLaunchIntentForPackage(pkg);
                    if (intent == null) {
                        intent = new Intent(Intent.ACTION_MAIN);
                        intent.addCategory(Intent.CATEGORY_LAUNCHER);
                        intent.setComponent(targetComp);
                    }
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
                    context.startActivity(intent);
                    android.os.Process.killProcess(android.os.Process.myPid());
                    System.exit(0);
                } catch (Exception e) {
                    Log.e(TAG, "Failed to restart application", e);
                }
            }, 300);
        } catch (Exception e) {
            Log.e(TAG, "Error changing app icon: " + e.getMessage(), e);
            call.reject("Failed to set app icon: " + e.getMessage());
        }
    }
}
