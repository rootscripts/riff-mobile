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

    @PluginMethod
    public void setAppIcon(PluginCall call) {
        String icon = call.getString("icon", "default");
        Context context = getContext();
        PackageManager pm = context.getPackageManager();
        String pkg = context.getPackageName();

        ComponentName defaultAlias = new ComponentName(pkg, pkg + ".MainActivityDefault");
        ComponentName gtaAlias = new ComponentName(pkg, pkg + ".MainActivityGTA");

        boolean isGta = "gta".equalsIgnoreCase(icon) || "gta6".equalsIgnoreCase(icon) || "gta 6".equalsIgnoreCase(icon) || (icon != null && icon.toLowerCase().contains("gta"));

        try {
            if (isGta) {
                pm.setComponentEnabledSetting(
                    gtaAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP
                );
                pm.setComponentEnabledSetting(
                    defaultAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                );
                Log.d(TAG, "Enabled GTA 6 launcher alias, disabled default alias");
            } else {
                pm.setComponentEnabledSetting(
                    defaultAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP
                );
                pm.setComponentEnabledSetting(
                    gtaAlias,
                    PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP
                );
                Log.d(TAG, "Enabled default launcher alias, disabled GTA 6 alias");
            }
            call.resolve();

            // Automatically restart the app to immediately apply launcher icon change
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                try {
                    Intent intent = pm.getLaunchIntentForPackage(pkg);
                    if (intent == null) {
                        intent = new Intent(Intent.ACTION_MAIN);
                        intent.addCategory(Intent.CATEGORY_LAUNCHER);
                        intent.setComponent(isGta ? gtaAlias : defaultAlias);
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
