package com.dynm0x.m0xplaylitz;

import android.graphics.Color;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * v2.1: edge-to-edge (no black bars), ~90 Hz refresh, hardware-layer WebView,
 * and a tiny bridge so the web UI knows the status-bar / nav-bar / keyboard heights.
 */
public class MainActivity extends BridgeActivity {
    private int insetTop = 0, insetBottom = 0, insetKb = 0, lastW = 0, lastH = 0;
    private float dens = 1f;
    private boolean playerOpen = false;
    private Rect seekRect = null;   // seek bar of the full-screen player: the system back swipe must not steal it

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MusicScannerPlugin.class);
        super.onCreate(savedInstanceState);

        Window w = getWindow();
        WindowCompat.setDecorFitsSystemWindows(w, false);          // draw behind the system bars
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 29) {                          // no automatic dark scrim
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= 28) {                          // draw into the notch area
            WindowManager.LayoutParams lp0 = w.getAttributes();
            lp0.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp0);
        }
        applyTheme(true, "#1A1A1A");                               // the web app switches it right after load

        WebView web = getBridge() != null ? getBridge().getWebView() : null;
        if (web != null) {
            web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            web.addJavascriptInterface(new Object() {
                @JavascriptInterface public String insets() { return insetTop + "," + insetBottom + "," + insetKb; }
                @JavascriptInterface public void setSeekExclusion(final int l, final int t, final int r, final int b) {
                    runOnUiThread(() -> { seekRect = (r > l && b > t) ? new Rect(l, t, r, b) : null; if (web != null) applyExclusions(web); });
                }
                @JavascriptInterface public void setPlayerOpen(final boolean open) {
                    runOnUiThread(() -> { playerOpen = open; if (web != null) applyExclusions(web); });
                }
                @JavascriptInterface public void updateStatusBar(final boolean isLight) {
                    runOnUiThread(() -> {
                        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
                        c.setAppearanceLightStatusBars(isLight);
                        c.setAppearanceLightNavigationBars(isLight);
                    });
                }
                @JavascriptInterface public void setTheme(final boolean dark, final String color) {
                    runOnUiThread(() -> applyTheme(dark, color));
                }
            }, "M0xNative");
            final float density = getResources().getDisplayMetrics().density;
            dens = density;
            ViewCompat.setOnApplyWindowInsetsListener(web, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
                boolean kb = insets.isVisible(WindowInsetsCompat.Type.ime());
                insetTop = Math.round(bars.top / density);
                insetBottom = kb ? 0 : Math.round(bars.bottom / density);
                insetKb = kb ? Math.round(ime.bottom / density) : 0;
                final String js = "window.m0xInsets&&m0xInsets(" + insetTop + "," + insetBottom + "," + insetKb + ")";
                v.post(() -> web.evaluateJavascript(js, null));
                return insets;
            });
            ViewCompat.requestApplyInsets(web);

            // Keep the system back/edge gestures off the app's own swipe areas (Android caps this at 200dp per edge)
            web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> { lastW = r - l; lastH = b - t; applyExclusions(v); });

            // Back never exits by surprise: the page decides (close sheet/player, go Home, "press again to exit")
            getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
                @Override public void handleOnBackPressed() {
                    web.evaluateJavascript("(window.handleAppBack?handleAppBack():false)", value -> {
                        if (!"true".equals(value)) moveTaskToBack(true);   // minimise; music keeps playing
                    });
                }
            });
        }
        boostRefreshRate();
    }

    @Override
    public void onResume() {
        super.onResume();
        boostRefreshRate();
    }

    /** Edge strips + bottom bar + (when the player is open) the seek bar are app gestures, not system back/home gestures. */
    private void applyExclusions(View v) {
        if (lastW == 0) return;
        int edge = Math.round(40 * dens), band = Math.round(80 * dens), bottom = Math.round(100 * dens);
        if (playerOpen) {   // full-screen player: the whole left edge belongs to the swipe-back drag (200dp is the system limit)
            int strip = Math.round(150 * dens), wide = Math.round(56 * dens);
            List<Rect> p = new ArrayList<>();
            p.add(new Rect(0, lastH / 2 - strip / 2, wide, lastH / 2 + strip / 2));
            if (seekRect != null) p.add(seekRect);
            ViewCompat.setSystemGestureExclusionRects(v, p);
            return;
        }
        List<Rect> rects = new ArrayList<>(Arrays.asList(
            new Rect(0, lastH / 2 - band / 2, edge, lastH / 2 + band / 2),
            new Rect(lastW - edge, lastH / 2 - band / 2, lastW, lastH / 2 + band / 2),
            new Rect(0, lastH - bottom, lastW, lastH)));
        if (seekRect != null) rects.add(seekRect);
        ViewCompat.setSystemGestureExclusionRects(v, rects);
    }

    private void applyTheme(boolean dark, String color) {
        int c;
        try { c = Color.parseColor(color); } catch (Exception e) { c = dark ? 0xFF1A1A1A : 0xFFF2F4F7; }
        Window w = getWindow();
        w.getDecorView().setBackgroundColor(c);                    // same colour as the app: no black behind the bars
        WindowInsetsControllerCompat ctl = WindowCompat.getInsetsController(w, w.getDecorView());
        ctl.setAppearanceLightStatusBars(!dark);                   // dark app = white clock/battery
        ctl.setAppearanceLightNavigationBars(!dark);
        if (getBridge() != null && getBridge().getWebView() != null) getBridge().getWebView().setBackgroundColor(c);
    }

    /** Ask the system for the display mode closest to 90 Hz at the current resolution. */
    private void boostRefreshRate() {
        try {
            Display d = Build.VERSION.SDK_INT >= 30 ? getDisplay() : getWindowManager().getDefaultDisplay();
            if (d == null) return;
            Display.Mode cur = d.getMode(), best = cur;
            for (Display.Mode m : d.getSupportedModes()) {
                if (m.getPhysicalWidth() != cur.getPhysicalWidth() || m.getPhysicalHeight() != cur.getPhysicalHeight()) continue;
                float a = Math.abs(m.getRefreshRate() - 90f), b = Math.abs(best.getRefreshRate() - 90f);
                if (a < b || (a == b && m.getRefreshRate() > best.getRefreshRate())) best = m;
            }
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.preferredDisplayModeId = best.getModeId();
            lp.preferredRefreshRate = best.getRefreshRate();
            getWindow().setAttributes(lp);
        } catch (Exception ignored) { }
    }
}
