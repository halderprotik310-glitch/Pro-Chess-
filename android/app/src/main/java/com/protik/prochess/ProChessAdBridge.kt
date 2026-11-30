package com.protik.prochess

import android.app.Activity
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.google.android.gms.ads.AdError
import com.google.android.gms.ads.AdRequest
import com.google.android.gms.ads.FullScreenContentCallback
import com.google.android.gms.ads.LoadAdError
import com.google.android.gms.ads.interstitial.InterstitialAd
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback
import com.google.android.gms.ads.rewarded.RewardedAd
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback
import com.google.android.gms.ads.rewarded.ServerSideVerificationOptions
import org.json.JSONObject

/**
 * Native Google Mobile Ads SDK Bridge for PRO CHESS GAME BY PROTIK.
 * Only dispatches reward earned events to WebView inside OnUserEarnedRewardListener.
 */
class ProChessAdBridge(
    private val activity: Activity,
    private val webView: WebView
) {
    private var activeInterstitial: InterstitialAd? = null
    private var activeRewarded: RewardedAd? = null

    @JavascriptInterface
    fun isNativeAdMobAvailable(): Boolean = true

    @JavascriptInterface
    fun showRewardedAdWithVerification(
        adUnitId: String,
        rewardNonce: String,
        customData: String,
        userId: String
    ) {
        if (adUnitId.startsWith("http://") || adUnitId.startsWith("https://") || !adUnitId.startsWith("ca-app-pub-")) {
            notifyWeb("window.__onProChessAdFailed", JSONObject().apply {
                put("rewardNonce", rewardNonce)
                put("reason", "Rejected invalid AdMob Rewarded Unit ID")
            })
            return
        }

        activity.runOnUiThread {
            val request = AdRequest.Builder().build()
            RewardedAd.load(
                activity,
                adUnitId,
                request,
                object : RewardedAdLoadCallback() {
                    override fun onAdFailedToLoad(error: LoadAdError) {
                        activeRewarded = null
                        notifyWeb("window.__onProChessAdFailed", JSONObject().apply {
                            put("rewardNonce", rewardNonce)
                            put("reason", error.message)
                        })
                    }

                    override fun onAdLoaded(ad: RewardedAd) {
                        activeRewarded = ad

                        val ssvOptions = ServerSideVerificationOptions.Builder()
                            .setUserId(userId)
                            .setCustomData(customData)
                            .build()
                        ad.setServerSideVerificationOptions(ssvOptions)

                        var rewardEarned = false

                        ad.fullScreenContentCallback = object : FullScreenContentCallback() {
                            override fun onAdFailedToShowFullScreenContent(adError: AdError) {
                                activeRewarded = null
                                notifyWeb("window.__onProChessAdFailed", JSONObject().apply {
                                    put("rewardNonce", rewardNonce)
                                    put("reason", adError.message)
                                })
                            }

                            override fun onAdDismissedFullScreenContent() {
                                activeRewarded = null
                                if (!rewardEarned) {
                                    notifyWeb("window.__onProChessAdClosedEarly", JSONObject().apply {
                                        put("rewardNonce", rewardNonce)
                                        put("reason", "User closed ad before earning reward")
                                    })
                                }
                            }
                        }

                        ad.show(activity) { _ ->
                            rewardEarned = true
                            notifyWeb("window.__onProChessAdRewardEarned", JSONObject().apply {
                                put("rewardNonce", rewardNonce)
                                put("customData", customData)
                                put("adUnitId", adUnitId)
                                put("platform", "android_webview_admob")
                            })
                        }
                    }
                }
            )
        }
    }

    @JavascriptInterface
    fun showInterstitial(adUnitId: String) {
        if (!adUnitId.startsWith("ca-app-pub-")) return
        activity.runOnUiThread {
            val request = AdRequest.Builder().build()
            InterstitialAd.load(
                activity,
                adUnitId,
                request,
                object : InterstitialAdLoadCallback() {
                    override fun onAdLoaded(interstitialAd: InterstitialAd) {
                        activeInterstitial = interstitialAd
                        interstitialAd.show(activity)
                    }

                    override fun onAdFailedToLoad(loadAdError: LoadAdError) {
                        activeInterstitial = null
                    }
                }
            )
        }
    }

    private fun notifyWeb(fnName: String, payload: JSONObject) {
        val js = "if (typeof $fnName === 'function') { $fnName(${payload}); }"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }
}
