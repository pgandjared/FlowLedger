package com.liuguang.ledger;

import android.content.res.Configuration;
import android.os.Build;
import android.os.PowerManager;
import android.view.View;
import android.view.Window;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Keep the area outside the WebView in sync with the theme chosen in the ledger. */
@CapacitorPlugin(name = "LedgerAppearance")
public class LedgerAppearancePlugin extends Plugin {
    private boolean light = false;
    private boolean reduced = false;

    @PluginMethod
    public void setSurface(PluginCall call) {
        boolean requested = Boolean.TRUE.equals(call.getBoolean("light"));
        boolean reduceMotion = Boolean.TRUE.equals(call.getBoolean("reduced"));
        getActivity().runOnUiThread(() -> {
            light = requested;
            reduced = reduceMotion;
            apply();
            call.resolve();
        });
    }

    @SuppressWarnings("deprecation")
    private void apply() {
        // In older WebViews Capacitor pads the decor and reads windowBackground when styling bars.
        getContext().getTheme().applyStyle(light ? R.style.LedgerLightSurface : R.style.LedgerDarkSurface, true);
        int color = light ? 0xFFF3F5FB : 0xFF0B0D12;
        Window window = getActivity().getWindow();
        window.getDecorView().setBackgroundColor(color);
        if (Build.VERSION.SDK_INT >= 35 && getBridge().getWebView() != null) {
            // Request smoothness only for frames the WebView is already drawing.
            // The OS chooses the refresh rate. No forced display mode or animation loop.
            PowerManager power = getContext().getSystemService(PowerManager.class);
            boolean conserve = reduced || (power != null && power.isPowerSaveMode());
            getBridge().getWebView().setRequestedFrameRate(conserve
                ? View.REQUESTED_FRAME_RATE_CATEGORY_DEFAULT : View.REQUESTED_FRAME_RATE_CATEGORY_HIGH);
        }
        if (Build.VERSION.SDK_INT >= 29) window.setNavigationBarContrastEnforced(false);
        if (Build.VERSION.SDK_INT < 35) {
            window.setStatusBarColor(color);
            window.setNavigationBarColor(Build.VERSION.SDK_INT < 26 ? 0xFF0B0D12 : color);
        }
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration configuration) {
        super.handleOnConfigurationChanged(configuration);
        getActivity().getWindow().getDecorView().post(this::apply);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        apply();
    }
}

