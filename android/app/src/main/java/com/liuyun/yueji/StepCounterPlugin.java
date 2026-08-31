package com.liuyun.yueji;

import android.Manifest;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Session-only step counter. Never claims pre-install or full-day historical steps. */
@CapacitorPlugin(name = "StepCounter", permissions = {
    @Permission(alias = "activity", strings = {Manifest.permission.ACTIVITY_RECOGNITION})
})
public class StepCounterPlugin extends Plugin implements SensorEventListener {
    private SensorManager manager;
    private float baseline = -1;
    private String day = "";
    private String localDay() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    @PluginMethod public void start(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && getPermissionState("activity") != PermissionState.GRANTED) {
            requestPermissionForAlias("activity", call, "activityPermission");
        } else { begin(call); }
    }
    @PermissionCallback private void activityPermission(PluginCall call) {
        if (getPermissionState("activity") == PermissionState.GRANTED) begin(call);
        else call.reject("运动权限未开启，请到系统设置授权或手动记录。");
    }
    private void begin(PluginCall call) {
        manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        Sensor sensor = manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
        if (sensor == null) { call.reject("这台设备没有计步传感器，请手动记录。"); return; }
        manager.unregisterListener(this);
        baseline = -1;
        day = localDay();
        if (!manager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_NORMAL)) {
            call.reject("计步传感器暂不可用，请稍后重试。"); return;
        }
        JSObject result = new JSObject(); result.put("available", true); call.resolve(result);
    }
    @PluginMethod public void stop(PluginCall call) { if (manager != null) manager.unregisterListener(this); call.resolve(); }
    @Override public void onSensorChanged(SensorEvent event) {
        float cumulative = event.values[0];
        String now = localDay();
        // The first sample after midnight establishes a new baseline: no guessed allocation across dates.
        if (baseline < 0 || cumulative < baseline || !now.equals(day)) { baseline = cumulative; day = now; }
        JSObject result = new JSObject();
        result.put("steps", Math.max(0, Math.round(cumulative - baseline)));
        result.put("date", day);
        notifyListeners("steps", result);
    }
    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }
    @Override protected void handleOnDestroy() { if (manager != null) manager.unregisterListener(this); }
}
