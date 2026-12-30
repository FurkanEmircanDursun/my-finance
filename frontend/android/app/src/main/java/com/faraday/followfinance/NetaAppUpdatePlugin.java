package com.faraday.followfinance;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.InstallStateUpdatedListener;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.InstallStatus;
import com.google.android.play.core.install.model.UpdateAvailability;

@CapacitorPlugin(name = "NetaAppUpdate")
public class NetaAppUpdatePlugin extends Plugin {
    private static final int REQUEST_CODE_UPDATE = 4748;
    private AppUpdateManager manager;
    private InstallStateUpdatedListener installListener;

    private AppUpdateManager getManager(Activity activity) {
        if (manager == null) {
            manager = AppUpdateManagerFactory.create(activity);
        }
        return manager;
    }

    @PluginMethod
    public void startUpdate(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject res = new JSObject();
            res.put("started", false);
            call.resolve(res);
            return;
        }
        String mode = call.getString("mode", "flexible");
        int updateType = "immediate".equalsIgnoreCase(mode)
            ? AppUpdateType.IMMEDIATE
            : AppUpdateType.FLEXIBLE;

        try {
            AppUpdateManager mgr = getManager(activity);
            mgr.getAppUpdateInfo().addOnSuccessListener(info -> {
                boolean available = info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE
                    || info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS;
                if (!available || !info.isUpdateTypeAllowed(updateType)) {
                    JSObject res = new JSObject();
                    res.put("started", false);
                    res.put("downloaded", info.installStatus() == InstallStatus.DOWNLOADED);
                    call.resolve(res);
                    return;
                }
                if (updateType == AppUpdateType.FLEXIBLE && installListener == null) {
                    installListener = state -> {
                        if (state.installStatus() == InstallStatus.DOWNLOADED) {
                            JSObject ev = new JSObject();
                            ev.put("status", "downloaded");
                            notifyListeners("updateDownloaded", ev);
                        }
                    };
                    mgr.registerListener(installListener);
                }
                try {
                    boolean started = mgr.startUpdateFlowForResult(
                        info,
                        activity,
                        AppUpdateOptions.newBuilder(updateType).build(),
                        REQUEST_CODE_UPDATE
                    );
                    JSObject res = new JSObject();
                    res.put("started", started);
                    call.resolve(res);
                } catch (Throwable ignored) {
                    JSObject res = new JSObject();
                    res.put("started", false);
                    call.resolve(res);
                }
            }).addOnFailureListener(err -> {
                JSObject res = new JSObject();
                res.put("started", false);
                call.resolve(res);
            });
        } catch (Throwable ignored) {
            JSObject res = new JSObject();
            res.put("started", false);
            call.resolve(res);
        }
    }

    @PluginMethod
    public void completeFlexibleUpdate(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.resolve();
            return;
        }
        try {
            getManager(activity).completeUpdate();
        } catch (Throwable ignored) {
            // Non-fatal if no downloaded flexible update is pending.
        }
        call.resolve();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        Activity activity = getActivity();
        if (manager == null || activity == null || activity.isFinishing()) return;
        try {
            manager.getAppUpdateInfo().addOnSuccessListener(info -> {
                if (info.installStatus() == InstallStatus.DOWNLOADED) {
                    JSObject ev = new JSObject();
                    ev.put("status", "downloaded");
                    notifyListeners("updateDownloaded", ev);
                }
            });
        } catch (Throwable ignored) {
            // Non-fatal resume check.
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (manager != null && installListener != null) {
            try {
                manager.unregisterListener(installListener);
            } catch (Throwable ignored) {
                // Ignore teardown race.
            }
            installListener = null;
        }
        super.handleOnDestroy();
    }
}
