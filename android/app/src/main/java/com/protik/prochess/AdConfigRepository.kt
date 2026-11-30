package com.protik.prochess

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class PublicAdConfig(
    val provider: String,
    val environmentMode: String,
    val activeAppId: String,
    val activeRewardedUnitId: String,
    val activeBannerUnitId: String,
    val activeInterstitialUnitId: String,
    val rewardedAdsEnabled: Boolean,
    val rewardEnabled: Boolean,
    val rewardAmount: Int
)

/**
 * Fetches ONLY non-secret public advertisement configuration from the PRO CHESS backend.
 * Administrative passwords and private API keys are never exposed to the Android client.
 */
class AdConfigRepository(private val baseUrl: String) {

    suspend fun fetchPublicAdConfig(): Result<PublicAdConfig> = withContext(Dispatchers.IO) {
        runCatching {
            val url = URL("${baseUrl.trimEnd('/')}/api/public/config")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 8000
                setRequestProperty("Accept", "application/json")
            }
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IllegalStateException("Backend config fetch failed with HTTP $code")
            }
            val body = conn.inputStream.bufferedReader().use { it.readText() }
            val root = JSONObject(body)
            val ads = root.getJSONObject("ads")

            val rewardedUnit = ads.getString("activeRewardedUnitId").trim()
            require(!rewardedUnit.startsWith("http://") && !rewardedUnit.startsWith("https://")) {
                "Rejected invalid website URL passed as AdMob Rewarded Unit ID"
            }

            PublicAdConfig(
                provider = ads.getString("provider"),
                environmentMode = ads.getString("environmentMode"),
                activeAppId = ads.getString("activeAppId"),
                activeRewardedUnitId = rewardedUnit,
                activeBannerUnitId = ads.optString("activeBannerUnitId", ""),
                activeInterstitialUnitId = ads.optString("activeInterstitialUnitId", ""),
                rewardedAdsEnabled = ads.getBoolean("rewardedAdsEnabled"),
                rewardEnabled = ads.getBoolean("rewardEnabled"),
                rewardAmount = ads.getInt("rewardAmount")
            )
        }
    }
}
