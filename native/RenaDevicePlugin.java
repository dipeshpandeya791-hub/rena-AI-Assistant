package com.rena.assistant;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.view.WindowManager;

import androidx.core.app.NotificationCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "RenaDevice")
public class RenaDevicePlugin extends Plugin {

    @PluginMethod
    public void torch(PluginCall call) {
        try {
            boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
            CameraManager cm = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            for (String id : cm.getCameraIdList()) {
                Boolean flash = cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (Boolean.TRUE.equals(flash)) {
                    cm.setTorchMode(id, on);
                    call.resolve();
                    return;
                }
            }
            call.reject("No flashlight on this device");
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void brightness(PluginCall call) {
        final int level = Math.max(0, Math.min(255, call.getInt("level", 128)));
        getActivity().runOnUiThread(() -> {
            WindowManager.LayoutParams lp = getActivity().getWindow().getAttributes();
            lp.screenBrightness = Math.max(level, 1) / 255f; // app-window brightness
            getActivity().getWindow().setAttributes(lp);
            call.resolve();
        });
    }

    @PluginMethod
    public void volume(PluginCall call) {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        int level = Math.max(0, Math.min(15, call.getInt("level", 7)));
        am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(level / 15f * max), 0);
        JSObject r = new JSObject();
        r.put("level", level);
        call.resolve(r);
    }

    @PluginMethod
    public void wifi(PluginCall call) {
        try {
            WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            WifiInfo info = wm.getConnectionInfo();
            JSObject r = new JSObject();
            r.put("ssid", info.getSSID());
            r.put("rssi", info.getRssi());
            r.put("linkSpeedMbps", info.getLinkSpeed());
            r.put("enabled", wm.isWifiEnabled());
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void notify(PluginCall call) {
        Context c = getContext();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(new NotificationChannel("rena", "Rena AI", NotificationManager.IMPORTANCE_DEFAULT));
        }
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, "rena")
                .setSmallIcon(c.getApplicationInfo().icon)
                .setContentTitle(call.getString("title", "Rena AI Assistant"))
                .setContentText(call.getString("text", "Task complete"))
                .setAutoCancel(true);
        nm.notify((int) (System.currentTimeMillis() % Integer.MAX_VALUE), b.build());
        call.resolve();
    }
}
