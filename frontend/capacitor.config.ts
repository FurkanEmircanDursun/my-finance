import type { CapacitorConfig } from '@capacitor/cli'
import { KeyboardResize } from '@capacitor/keyboard'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const iosHasFirebase = existsSync(resolve(__dirname, 'ios/App/App/GoogleService-Info.plist'))

const config: CapacitorConfig = {
  appId: 'com.faraday.followfinance',
  appName: 'Neta',
  webDir: 'dist',
  // Native bridge payloads can include the user's exported financial records.
  loggingBehavior: 'none',
  android: {
    // Firebase, OAuth and market-data providers use HTTPS.
    allowMixedContent: false,
  },
  ios: {
    // FirebaseAuthentication configures the native Firebase SDK during plugin
    // registration. Keep the offline app usable until its actual iOS app config
    // is installed; never substitute Android/web Firebase credentials.
    includePlugins: [
      '@capacitor-firebase/analytics',
      ...(iosHasFirebase
        ? ['@capacitor-firebase/authentication', '@capacitor-firebase/crashlytics', '@capacitor-firebase/app-check']
        : []),
      '@capacitor/app', '@capacitor/keyboard', '@capacitor/local-notifications',
      '@capacitor/splash-screen', '@capacitor/status-bar',
      '@revenuecat/purchases-capacitor',
    ],
  },
  plugins: {
    Keyboard: {
      resize: KeyboardResize.Native,
      resizeOnFullScreen: true,
      autoBackdropColor: 'dom',
    },
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#07090C',
      androidSplashResourceName: 'launch_splash',
    },
    PushNotifications: { presentationOptions: ['alert', 'sound'] },
    FirebaseAuthentication: {
      // The app's own Firebase JS SDK session (see `firebase/auth.ts`) is the
      // single source of truth for who is signed in — on web and on native
      // alike. Without this the plugin would also sign the native Android
      // Firebase Auth SDK in on its own, producing a second session that the
      // JS side never looks at and that can drift out of sync with it.
      skipNativeAuth: true,
      providers: ['google.com', 'apple.com'],
    },
  },
}

export default config
