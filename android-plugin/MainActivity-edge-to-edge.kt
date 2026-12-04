package com.dynm0x.m0xplaylitz

import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    private var topInset = 0
    private var bottomInset = 0
    private var keyboardInset = 0
    private var fullPlayer = false

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(MusicScannerPlugin::class.java)
        super.onCreate(savedInstanceState)

        configureEdgeToEdge()

        val web = bridge?.webView ?: run {
            applyStatusBarMode(false)
            return
        }

        web.setBackgroundColor(Color.TRANSPARENT)
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null)

        web.addJavascriptInterface(object {
            @JavascriptInterface
            fun updateStatusBar(isFullPlayer: Boolean) {
                runOnUiThread { applyStatusBarMode(isFullPlayer) }
            }

            @JavascriptInterface
            fun insets(): String = "$topInset,$bottomInset,$keyboardInset"
        }, "Android")

        val density = resources.displayMetrics.density
        ViewCompat.setOnApplyWindowInsetsListener(web) { view, insets ->
            val bars: Insets = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val keyboardVisible = insets.isVisible(WindowInsetsCompat.Type.ime())

            topInset = (bars.top / density).toInt()
            bottomInset = if (keyboardVisible) 0 else (bars.bottom / density).toInt()
            keyboardInset = if (keyboardVisible) (ime.bottom / density).toInt() else 0

            view.post {
                web.evaluateJavascript(
                    "window.m0xInsets&&window.m0xInsets($topInset,$bottomInset,$keyboardInset)",
                    null
                )
                applyGestureExclusions(web)
            }
            insets
        }

        ViewCompat.requestApplyInsets(web)
        web.post { applyGestureExclusions(web) }
        applyStatusBarMode(false)
    }

    private fun configureEdgeToEdge() {
        WindowCompat.setDecorFitsSystemWindows(window, false)

        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        window.setBackgroundDrawableResource(android.R.color.transparent)
        window.decorView.setBackgroundColor(Color.TRANSPARENT)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
            window.navigationBarDividerColor = Color.TRANSPARENT
        }

        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)
    }

    private fun applyStatusBarMode(full: Boolean) {
        fullPlayer = full
        val controller = WindowCompat.getInsetsController(window, window.decorView)

        // true = dark status-bar icons; false = light status-bar icons.
        // Home uses dark icons; the immersive player uses light icons.
        controller.isAppearanceLightStatusBars = !full

        // Keep the gesture/navigation indicator light over the app.
        controller.isAppearanceLightNavigationBars = false

        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
    }

    private fun applyGestureExclusions(view: View) {
        val density = resources.displayMetrics.density
        val edge = (80 * density).toInt()
        val bottom = (110 * density).toInt()
        val width = view.width
        val height = view.height
        if (width <= 0 || height <= 0) return

        val rects = listOf(
            Rect(0, 0, edge.coerceAtMost(width), height),
            Rect((width - edge).coerceAtLeast(0), 0, width, height),
            Rect(0, (height - bottom).coerceAtLeast(0), width, height)
        )
        ViewCompat.setSystemGestureExclusionRects(view, rects)
    }

    @Deprecated("Back is routed to the web player so it stays inside the app.")
    override fun onBackPressed() {
        val web = bridge?.webView
        if (web != null) {
            web.evaluateJavascript(
                "window.handleAppBack && window.handleAppBack()",
                null
            )
        } else {
            super.onBackPressed()
        }
    }
}
