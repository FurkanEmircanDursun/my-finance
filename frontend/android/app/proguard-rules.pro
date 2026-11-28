# Mizan Production R8 / ProGuard Rules
# Keeps Capacitor JS bridge plugins, custom SharedPdfPlugin, Firebase SDKs,
# Play Integrity App Check, and readable Crashlytics stack traces.

# Preserve stack trace metadata for Firebase Crashlytics mapping uploads
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# Capacitor core & JS bridge interfaces
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}

# Mizan custom native classes (MainActivity, SharedPdfPlugin, SharedPdfCopy)
-keep class com.faraday.followfinance.** { *; }

# Official Capacitor & Capawesome Firebase plugins
-keep class com.capacitorjs.plugins.** { *; }
-keep class io.capawesome.capacitorjs.plugins.firebase.** { *; }

# Google Play Integrity & Credential Manager / Firebase Auth
-keep class com.google.android.play.core.integrity.** { *; }
-keep class com.google.firebase.appcheck.** { *; }
-keep class com.google.firebase.crashlytics.** { *; }
-keep class androidx.credentials.** { *; }
-keep class com.google.android.libraries.identity.googleid.** { *; }
