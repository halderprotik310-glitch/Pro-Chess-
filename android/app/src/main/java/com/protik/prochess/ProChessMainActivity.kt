package com.protik.prochess

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.lifecycleScope
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.AdSize
import com.google.android.gms.ads.AdView
import com.google.android.gms.ads.MobileAds
import kotlinx.coroutines.launch

/**
 * Main Android WebView Host for PRO CHESS GAME BY PROTIK.
 * - Uses BuildConfig.APP_BASE_URL (dev in debug, live production URL in release).
 * - Displays SplashScreen with Royal Navy & Gold branding.
 * - Hosts Google AdMob Banner + native Rewarded/Interstitial AdMob JS Bridge.
 * - Supports downloading AI-generated PNG artwork directly to device gallery/Pictures.
 */
class ProChessMainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bannerContainer: FrameLayout
    private var bannerAdView: AdView? = null
    private val appBaseUrl: String = BuildConfig.APP_BASE_URL
    private val configRepo by lazy { AdConfigRepository(appBaseUrl) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        MobileAds.initialize(this) {}

        val rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(resources.getColor(R.color.royal_navy, theme))
        }

        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.allowFileAccess = false
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    val appHost = Uri.parse(appBaseUrl).host
                    if (uri.host != null && uri.host != appHost) {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        return true
                    }
                    return false
                }
            }
            setDownloadListener { url, _, _, mimeType, _ ->
                if (url.startsWith("data:image/")) {
                    saveDataUrlImageToGallery(url, mimeType ?: "image/png")
                } else {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                }
            }
            addJavascriptInterface(ProChessAdBridge(this@ProChessMainActivity, this), "AndroidAdMob")
        }

        bannerContainer = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                gravity = Gravity.CENTER_HORIZONTAL
            }
        }

        rootLayout.addView(webView)
        rootLayout.addView(bannerContainer)
        setContentView(rootLayout)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        webView.loadUrl(appBaseUrl)

        val fallbackBannerId = if (BuildConfig.USE_TEST_ADS) {
            BuildConfig.TEST_BANNER_UNIT_ID
        } else {
            BuildConfig.PROD_BANNER_UNIT_ID
        }

        lifecycleScope.launch {
            val remoteCfg = configRepo.fetchPublicAdConfig().getOrNull()
            val bannerUnitId = when {
                BuildConfig.USE_TEST_ADS -> BuildConfig.TEST_BANNER_UNIT_ID
                remoteCfg != null && remoteCfg.activeBannerUnitId.startsWith("ca-app-pub-") ->
                    remoteCfg.activeBannerUnitId
                else -> fallbackBannerId
            }
            attachBannerAd(bannerUnitId)
        }
    }

    private fun attachBannerAd(unitId: String) {
        if (!unitId.startsWith("ca-app-pub-")) return
        bannerContainer.removeAllViews()
        val adView = AdView(this).apply {
            adUnitId = unitId
            setAdSize(AdSize.BANNER)
        }
        bannerAdView = adView
        bannerContainer.addView(adView)
        adView.loadAd(AdRequest.Builder().build())
    }

    private fun saveDataUrlImageToGallery(dataUrl: String, defaultMime: String) {
        runCatching {
            val commaIndex = dataUrl.indexOf(',')
            if (commaIndex == -1) return
            val header = dataUrl.substring(5, commaIndex)
            val mime = header.substringBefore(';').ifBlank { defaultMime }
            val ext = if (mime.contains("jpeg") || mime.contains("jpg")) "jpg" else "png"
            val bytes = Base64.decode(dataUrl.substring(commaIndex + 1), Base64.DEFAULT)

            val fileName = "pro_chess_ai_${System.currentTimeMillis()}.$ext"
            val values = ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
                put(MediaStore.Images.Media.MIME_TYPE, mime)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/ProChessAI")
                }
            }
            val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
                ?: return
            contentResolver.openOutputStream(uri)?.use { out -> out.write(bytes) }
            Toast.makeText(this, "Saved $fileName to Pictures/ProChessAI", Toast.LENGTH_SHORT).show()
        }.onFailure {
            Toast.makeText(this, "Unable to save image: ${it.message}", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onResume() {
        super.onResume()
        bannerAdView?.resume()
    }

    override fun onPause() {
        bannerAdView?.pause()
        super.onPause()
    }

    override fun onDestroy() {
        bannerAdView?.destroy()
        webView.removeJavascriptInterface("AndroidAdMob")
        webView.destroy()
        super.onDestroy()
    }
}
