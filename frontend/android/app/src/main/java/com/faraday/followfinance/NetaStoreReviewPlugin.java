package com.faraday.followfinance;

import android.app.Activity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Task;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

@CapacitorPlugin(name = "NetaStoreReview")
public class NetaStoreReviewPlugin extends Plugin {

    @PluginMethod
    public void requestReview(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            JSObject result = new JSObject();
            result.put("requested", false);
            call.resolve(result);
            return;
        }
        try {
            ReviewManager manager = ReviewManagerFactory.create(activity);
            Task<ReviewInfo> request = manager.requestReviewFlow();
            request.addOnCompleteListener(task -> {
                if (!task.isSuccessful() || task.getResult() == null) {
                    JSObject result = new JSObject();
                    result.put("requested", false);
                    call.resolve(result);
                    return;
                }
                ReviewInfo reviewInfo = task.getResult();
                Task<Void> flow = manager.launchReviewFlow(activity, reviewInfo);
                flow.addOnCompleteListener(flowTask -> {
                    JSObject result = new JSObject();
                    result.put("requested", true);
                    call.resolve(result);
                });
            });
        } catch (Throwable ignored) {
            JSObject result = new JSObject();
            result.put("requested", false);
            call.resolve(result);
        }
    }
}
