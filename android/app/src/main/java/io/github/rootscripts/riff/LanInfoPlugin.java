package io.github.rootscripts.riff;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.net.Inet4Address;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.util.Collections;

@CapacitorPlugin(name = "LanInfo")
public class LanInfoPlugin extends Plugin {

    @PluginMethod
    public void getLocalIPv4(PluginCall call) {
        JSArray list = new JSArray();
        try {
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (nif == null || !nif.isUp() || nif.isLoopback()) continue;
                String name = nif.getName() == null ? "" : nif.getName();
                for (InterfaceAddress ia : nif.getInterfaceAddresses()) {
                    if (ia == null || !(ia.getAddress() instanceof Inet4Address)) continue;
                    String addr = ia.getAddress().getHostAddress();
                    if (addr == null || addr.startsWith("127.") || addr.startsWith("169.254.")) continue;
                    JSObject item = new JSObject();
                    item.put("name", name);
                    item.put("address", addr);
                    item.put("prefixLength", (int) ia.getNetworkPrefixLength());
                    list.put(item);
                }
            }
        } catch (Exception ignored) {
        }
        JSObject ret = new JSObject();
        ret.put("interfaces", list);
        call.resolve(ret);
    }
}
