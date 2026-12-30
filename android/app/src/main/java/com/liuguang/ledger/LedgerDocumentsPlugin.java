package com.liuguang.ledger;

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
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** One document at a time. No path access or persistent storage grant. */
@CapacitorPlugin(name = "LedgerDocuments")
public class LedgerDocumentsPlugin extends Plugin {
    private static final int MAX_BYTES = 24 * 1024 * 1024;

    @Override
    protected Bundle saveInstanceState() {
        // Never persist a pending backup payload in Android's saved activity state.
        return null;
    }

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "");
        String text = call.getString("text");
        if (text == null || text.getBytes(StandardCharsets.UTF_8).length > MAX_BYTES
                || !name.matches("[A-Za-z0-9_.-]+[.](json|csv)")) {
            call.reject("文件名无效或文件超过 24 MB");
            return;
        }
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(name.endsWith(".csv") ? "text/csv" : "application/json")
            .putExtra(Intent.EXTRA_TITLE, name);
        openPicker(call, picker, "onSave");
    }

    @PluginMethod
    public void open(PluginCall call) {
        // Some HyperOS providers identify .json as text/plain or octet-stream.
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        openPicker(call, picker, "onOpen");
    }

    private void openPicker(PluginCall call, Intent intent, String callback) {
        getActivity().runOnUiThread(() -> {
            try {
                startActivityForResult(call, intent, callback);
            } catch (RuntimeException e) {
                call.reject("系统文件选择器不可用");
            }
        });
    }

    private Uri selected(PluginCall call, ActivityResult result) {
        if (call == null) return null;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return null;
        }
        Uri uri = result.getData().getData();
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            call.reject("无法访问所选文件");
            return null;
        }
        return uri;
    }

    @ActivityCallback
    private void onSave(PluginCall call, ActivityResult result) {
        Uri uri = selected(call, result);
        if (uri == null) return;
        execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException();
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
                out.flush();
            } catch (IOException | RuntimeException e) {
                call.reject("文件写入失败，请检查剩余空间或更换目录");
                return;
            }
            call.resolve(new JSObject());
        });
    }

    @ActivityCallback
    private void onOpen(PluginCall call, ActivityResult result) {
        Uri uri = selected(call, result);
        if (uri == null) return;
        execute(() -> {
            try (InputStream in = getContext().getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                if (in == null) throw new IOException();
                byte[] block = new byte[8192];
                int n;
                while ((n = in.read(block)) != -1) {
                    if (out.size() + n > MAX_BYTES) {
                        call.reject("仅支持 24 MB 以内的备份");
                        return;
                    }
                    out.write(block, 0, n);
                }
                JSObject response = new JSObject();
                response.put("text", out.toString("UTF-8"));
                call.resolve(response);
            } catch (IOException | RuntimeException e) {
                call.reject("文件读取失败，请重新选择");
            }
        });
    }
}

