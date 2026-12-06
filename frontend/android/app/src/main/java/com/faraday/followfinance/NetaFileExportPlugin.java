package com.faraday.followfinance;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "NetaFileExport")
public class NetaFileExportPlugin extends Plugin {
    private static final Pattern MIME_TYPE = Pattern.compile("[A-Za-z0-9][A-Za-z0-9.+_-]*/[A-Za-z0-9][A-Za-z0-9.+_-]*");
    private final AtomicBoolean saving = new AtomicBoolean();

    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename");
        String text = call.getString("text");
        String mime = call.getString("mimeType", "").split(";", 2)[0].trim();
        if (!FileExport.isSafeName(filename) || text == null || !MIME_TYPE.matcher(mime).matches()) {
            call.reject("Kaydedilecek dosya bilgileri geçersiz.");
            return;
        }
        if (!saving.compareAndSet(false, true)) {
            call.reject("Açık dosya kaydetme işlemini tamamla.");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime)
            .putExtra(Intent.EXTRA_TITLE, filename);
        getBridge().executeOnMainThread(() -> {
            try {
                startActivityForResult(call, intent, "saveResult");
            } catch (RuntimeException failure) {
                saving.set(false);
                call.reject("Dosya kaydetme ekranı açılamadı.");
            }
        });
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            saving.set(false);
            return;
        }
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            saving.set(false);
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        String text = call.getString("text");
        if (result.getResultCode() != Activity.RESULT_OK || destination == null || text == null
            || !ContentResolver.SCHEME_CONTENT.equals(destination.getScheme())) {
            saving.set(false);
            call.reject("Dosya hedefi açılamadı.");
            return;
        }

        getBridge().execute(() -> {
            try {
                FileExport.writeUtf8(getContext().getContentResolver().openOutputStream(destination, "wt"), text);
            } catch (IOException | RuntimeException failure) {
                call.reject("Dosya kaydedilemedi.");
                return;
            } finally {
                saving.set(false);
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }

    @Override
    protected Bundle saveInstanceState() {
        // Do not put financial records into Android's saved-activity state.
        return null;
    }
}
