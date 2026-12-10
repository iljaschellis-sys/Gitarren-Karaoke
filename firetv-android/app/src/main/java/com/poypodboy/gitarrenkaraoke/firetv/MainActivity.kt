package com.poypodboy.gitarrenkaraoke.firetv

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var fullscreenContainer: FrameLayout
    private lateinit var errorView: LinearLayout
    private lateinit var retryButton: Button
    private lateinit var connectivityManager: ConnectivityManager

    private var customView: View? = null
    private var customViewCallback: WebChromeClient.CustomViewCallback? = null
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private var lastBackPressMs: Long = 0L

    companion object {
        private const val START_URL = "https://meine-web-app-be1a7.web.app/tv"
        private val APP_HOSTS = setOf(
            "meine-web-app-be1a7.web.app",
            "meine-web-app-be1a7.firebaseapp.com"
        )
        private val YOUTUBE_HOSTS = setOf(
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "youtu.be",
            "youtube-nocookie.com",
            "www.youtube-nocookie.com"
        )
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED)
        hideSystemBars()

        connectivityManager = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#140F0C"))
        }

        webView = WebView(this).apply {
            // Keep LAYER_TYPE_NONE with window hardware acceleration so SurfaceView/TextureView
            // video layers inside YouTube iframes are not clipped by an offscreen FBO layer.
            setBackgroundColor(Color.TRANSPARENT)
            setLayerType(View.LAYER_TYPE_NONE, null)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
            }
            isFocusable = true
            isFocusableInTouchMode = true
        }

        fullscreenContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            visibility = View.GONE
        }

        errorView = buildErrorView()

        rootContainer.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        rootContainer.addView(
            errorView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        rootContainer.addView(
            fullscreenContainer,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        setContentView(rootContainer)
        configureWebView()
        registerBackNavigation()

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            loadStartOrShowOffline()
        }
    }

    private fun loadStartOrShowOffline() {
        if (!isNetworkAvailable()) {
            showOfflineScreen()
            return
        }
        errorView.visibility = View.GONE
        webView.visibility = View.VISIBLE
        webView.loadUrl(START_URL)
    }

    private fun showOfflineScreen() {
        webView.visibility = View.GONE
        errorView.visibility = View.VISIBLE
        retryButton.requestFocus()
    }

    private fun isNetworkAvailable(): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val network = connectivityManager.activeNetwork ?: return false
                val caps = connectivityManager.getNetworkCapabilities(network) ?: return false
                caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            } else {
                @Suppress("DEPRECATION")
                connectivityManager.activeNetworkInfo?.isConnected == true
            }
        } catch (_: Exception) {
            true
        }
    }

    private fun buildErrorView(): LinearLayout {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = android.view.Gravity.CENTER
            setBackgroundColor(Color.parseColor("#140F0C"))
            setPadding(96, 72, 96, 72)
            visibility = View.GONE
        }

        val title = TextView(this).apply {
            text = getString(R.string.offline_title)
            setTextColor(Color.parseColor("#FFF8F1"))
            textSize = 28f
            gravity = android.view.Gravity.CENTER
        }

        val subtitle = TextView(this).apply {
            text = getString(R.string.offline_subtitle)
            setTextColor(Color.parseColor("#D6C6B8"))
            textSize = 18f
            gravity = android.view.Gravity.CENTER
            setPadding(0, 20, 0, 36)
        }

        val focusedBg = GradientDrawable().apply {
            setColor(Color.parseColor("#B5522A"))
            cornerRadius = 999f
            setStroke(6, Color.parseColor("#E7B15A"))
        }
        val normalBg = GradientDrawable().apply {
            setColor(Color.parseColor("#8C3D1C"))
            cornerRadius = 999f
        }

        retryButton = Button(this).apply {
            text = getString(R.string.retry)
            setTextColor(Color.parseColor("#FFF8F1"))
            textSize = 18f
            background = normalBg
            setPadding(64, 28, 64, 28)
            isFocusable = true
            isFocusableInTouchMode = true
            setOnFocusChangeListener { _, hasFocus ->
                background = if (hasFocus) focusedBg else normalBg
            }
            setOnClickListener {
                loadStartOrShowOffline()
            }
        }

        container.addView(title)
        container.addView(subtitle)
        container.addView(retryButton)
        return container
    }

    private fun getAppVersionName(): String {
        return try {
            val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                packageManager.getPackageInfo(
                    packageName,
                    android.content.pm.PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                packageManager.getPackageInfo(packageName, 0)
            }
            info.versionName?.takeIf { it.isNotBlank() } ?: "1.0"
        } catch (_: Exception) {
            "1.0"
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)
        val appVersion = getAppVersionName()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setGeolocationEnabled(false)
            mediaPlaybackRequiresUserGesture = false
            loadsImagesAutomatically = true
            useWideViewPort = true
            loadWithOverviewMode = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
            userAgentString = userAgentString
                .replace("; wv)", ")")
                .replace("Version/4.0 ", "") + " GitarrenKaraokeFireTV/$appVersion"
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun getDefaultVideoPoster(): Bitmap {
                return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null) return
                if (customView != null) {
                    callback?.onCustomViewHidden()
                    return
                }
                customView = view
                customViewCallback = callback
                fullscreenContainer.addView(
                    view,
                    FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT
                    )
                )
                fullscreenContainer.visibility = View.VISIBLE
                fullscreenContainer.bringToFront()
                webView.visibility = View.INVISIBLE
                view.requestFocus()
                hideSystemBars()
            }

            override fun onHideCustomView() {
                exitFullscreen()
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url ?: return false
                val scheme = url.scheme?.lowercase() ?: return true
                val host = url.host?.lowercase() ?: ""
                val isMainFrame = request.isForMainFrame

                if (scheme == "http" || scheme == "https") {
                    if (APP_HOSTS.contains(host)) {
                        return false
                    }
                    // Allow embedded YouTube iframes inside the app, but keep top-level
                    // navigation locked to the Fire TV web app so the user never gets trapped.
                    if (!isMainFrame && YOUTUBE_HOSTS.contains(host)) {
                        return false
                    }
                    return true
                }

                // Ignore non-HTTP schemes (e.g., Google Play intent:// URLs) on Fire TV.
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (errorView.visibility != View.VISIBLE) {
                    webView.requestFocus()
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    showOfflineScreen()
                }
            }
        }
    }

    private fun registerNetworkMonitor() {
        if (networkCallback != null) return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    if (errorView.visibility == View.VISIBLE) {
                        loadStartOrShowOffline()
                    } else {
                        webView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('tv-network', { detail: { online: true } }))",
                            null
                        )
                    }
                }
            }

            override fun onLost(network: Network) {
                runOnUiThread {
                    if (isFinishing || isDestroyed) return@runOnUiThread
                    if (!isNetworkAvailable()) {
                        webView.evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('tv-network', { detail: { online: false } }))",
                            null
                        )
                    }
                }
            }
        }
        try {
            val request = NetworkRequest.Builder()
                .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            connectivityManager.registerNetworkCallback(request, callback)
            networkCallback = callback
        } catch (_: Exception) {
            // Safe fallback if system restricts background network callbacks.
        }
    }

    private fun unregisterNetworkMonitor() {
        val callback = networkCallback ?: return
        networkCallback = null
        try {
            connectivityManager.unregisterNetworkCallback(callback)
        } catch (_: Exception) {
            // Ignore if already unregistered.
        }
    }

    private fun exitFullscreen() {
        val view = customView ?: return
        fullscreenContainer.removeView(view)
        fullscreenContainer.visibility = View.GONE
        customView = null
        customViewCallback?.onCustomViewHidden()
        customViewCallback = null
        webView.visibility = View.VISIBLE
        webView.requestFocus()
        hideSystemBars()
    }

    private fun registerBackNavigation() {
        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (customView != null) {
                        exitFullscreen()
                        return
                    }
                    if (errorView.visibility == View.VISIBLE) {
                        handleDoubleBackExit()
                        return
                    }
                    webView.evaluateJavascript(
                        "(function(){ return window.__tvHandleBack ? Boolean(window.__tvHandleBack()) : false; })()"
                    ) { result ->
                        if (isFinishing || isDestroyed) return@evaluateJavascript
                        runOnUiThread {
                            if (isFinishing || isDestroyed) return@runOnUiThread
                            if (result == "true") {
                                return@runOnUiThread
                            }
                            if (webView.canGoBack()) {
                                webView.goBack()
                                return@runOnUiThread
                            }
                            handleDoubleBackExit()
                        }
                    }
                }
            }
        )
    }

    private fun handleDoubleBackExit() {
        val now = SystemClock.elapsedRealtime()
        if (now - lastBackPressMs <= 2500L) {
            finish()
        } else {
            lastBackPressMs = now
            Toast.makeText(
                this@MainActivity,
                R.string.press_back_again_to_exit,
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (customView == null && errorView.visibility != View.VISIBLE && !webView.hasFocus()) {
            webView.requestFocus()
        }
        if (event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_MENU -> {
                    loadStartOrShowOffline()
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('tv-media-key', { detail: 'toggle' }))",
                        null
                    )
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_PLAY -> {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('tv-media-key', { detail: 'play' }))",
                        null
                    )
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_PAUSE -> {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('tv-media-key', { detail: 'pause' }))",
                        null
                    )
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_REWIND -> {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('tv-media-key', { detail: 'rewind' }))",
                        null
                    )
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> {
                    webView.evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('tv-media-key', { detail: 'forward' }))",
                        null
                    )
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onStart() {
        super.onStart()
        registerNetworkMonitor()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        webView.resumeTimers()
        hideSystemBars()
    }

    override fun onPause() {
        webView.onPause()
        webView.pauseTimers()
        super.onPause()
    }

    override fun onStop() {
        unregisterNetworkMonitor()
        super.onStop()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        unregisterNetworkMonitor()
        exitFullscreen()
        webView.stopLoading()
        webView.webChromeClient = null
        webView.webViewClient = WebViewClient()
        rootContainer.removeAllViews()
        webView.destroy()
        super.onDestroy()
    }
}
