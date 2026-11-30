# Preserve ProChessAdBridge @JavascriptInterface methods in R8 release APK & AAB builds
-keepclassmembers class com.protik.prochess.ProChessAdBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*

# Preserve AdConfigRepository model & JSON parsing
-keep class com.protik.prochess.PublicAdConfig { *; }
-keep class com.protik.prochess.AdConfigRepository { *; }

# Preserve Google Mobile Ads SDK classes
-keep class com.google.android.gms.ads.** { *; }
-dontwarn com.google.android.gms.ads.**
