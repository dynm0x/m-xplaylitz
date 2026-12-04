package com.dynm0x.m0xplaylitz

import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    private var topInset = 0
    private var bottomInset = 0
    private var keyboardInset = 0
    private var fullPlayer = false

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(MusicScannerPlugin::class.java)
        super.onCreate(savedInstanceState)

        val window = window
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= 29) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)

        val web = getBridge()?.webView
        if (web != null) {
            web.setBackgroundColor(Color.TRANSPARENT)
            web.setLayerType(View.LAYER_TYPE_HARDWARE, null)
            web.addJavascriptInterface(object {
                @JavascriptInterface fun updateStatusBar(isFullPlayer: Boolean) {
                    runOnUiThread {
                        fullPlayer = isFullPlayer
                        val controller = WindowCompat.getInsetsController(window, window.decorView)
                        controller.isAppearanceLightStatusBars = !fullPlayer
                        controller.isAppearanceLightNavigationBars = false
                    }
                }
                @JavascriptInterface fun insets(): String = "$topInset,$bottomInset,$keyboardInset"
            }, "Android")

            val density = resources.displayMetrics.density
            ViewCompat.setOnApplyWindowInsetsListener(web) { view, insets ->
                val bars: Insets = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
                )
                val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
                val keyboardVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
                topInset = (bars.top / density).toInt()
                bottomInset = if (keyboardVisible) 0 else (bars.bottom / density).toInt()
                keyboardInset = if (keyboardVisible) (ime.bottom / density).toInt() else 0
                view.post {
                    web.evaluateJavascript(
                        "window.m0xInsets&&window.m0xInsets($topInset,$bottomInset,$keyboardInset)", null
                    )
                    applyGestureExclusions(web)
                }
                insets
            }
            ViewCompat.requestApplyInsets(web)
            web.post { applyGestureExclusions(web) }
        }
        applyStatusBarMode(false)
    }


    @Deprecated("Handled by the web app to keep Back inside the player")
    override fun onBackPressed() {
        val web = getBridge()?.webView
        if (web != null) {
            web.evaluateJavascript("window.handleAppBack && window.handleAppBack()", null)
        } else {
            super.onBackPressed()
        }
    }

    private fun applyStatusBarMode(full: Boolean) {
        fullPlayer = full
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.isAppearanceLightStatusBars = !full
        controller.isAppearanceLightNavigationBars = false
    }

    private fun applyGestureExclusions(view: View) {
        val density = resources.displayMetrics.density
        val edge = (80 * density).toInt()
        val bottom = (110 * density).toInt()
        val w = view.width
        val h = view.height
        if (w <= 0 || h <= 0) return
        val rects = listOf(
            Rect(0, 0, edge.coerceAtMost(w), h),
            Rect((w - edge).coerceAtLeast(0), 0, w, h),
            Rect(0, (h - bottom).coerceAtLeast(0), w, h)
        )
        ViewCompat.setSystemGestureExclusionRects(view, rects)
    }
}
