# Neta Production R8 / ProGuard Rules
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

# Neta custom native classes (MainActivity, SharedPdfPlugin, SharedPdfCopy, NetaStoreReviewPlugin, NetaAppUpdatePlugin)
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

# Capawesome compiles the optional Facebook handler against compile-only types.
# This app configures Google and Apple, so it never initializes that handler.
-dontwarn com.facebook.AccessToken
-dontwarn com.facebook.CallbackManager
-dontwarn com.facebook.CallbackManager$Factory
-dontwarn com.facebook.FacebookCallback
-dontwarn com.facebook.FacebookException
-dontwarn com.facebook.login.LoginManager
-dontwarn com.facebook.login.LoginResult
-dontwarn com.facebook.login.widget.LoginButton
