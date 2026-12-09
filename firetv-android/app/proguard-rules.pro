# Keep WebView and AndroidX interfaces intact
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
