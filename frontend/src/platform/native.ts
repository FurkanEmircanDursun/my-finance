import { Capacitor, registerPlugin } from '@capacitor/core'
import { isNative } from './index'

export type ResolvedTheme = 'light' | 'dark'

/** "system" is a setting, not a colour — this is what the status bar actually needs. */
export function resolveTheme(themeSetting: 'light' | 'dark' | 'system'): ResolvedTheme {
  if (themeSetting !== 'system') return themeSetting
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Matches the status bar to the app's own theme; a no-op on web.
 *
 * The bar overlays the WebView rather than reserving a strip of its own, so the
 * app's own background runs the full height of the screen the way every current
 * banking app's does. That is only safe because the layout now pads itself with
 * `env(safe-area-inset-top)` — see `--safe-top` in `styles/index.css`. Turning
 * one on without the other puts the header under the clock.
 */
export async function syncStatusBar(theme: ResolvedTheme): Promise<void> {
  if (!isNative()) return
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar')
    // Android 15+ enforces edge-to-edge; an unsupported overlay call must not
    // prevent the icon contrast from following the app's selected theme.
    await StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {})
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light })
  } catch {
    // Keep theme changes usable when the native status-bar plugin is unavailable.
  }
  if (Capacitor.getPlatform() === 'ios') {
    try {
      const { Keyboard, KeyboardStyle } = await import('@capacitor/keyboard')
      await Keyboard.setStyle({ style: theme === 'dark' ? KeyboardStyle.Dark : KeyboardStyle.Light }).catch(() => {})
    } catch {
      // Keyboard plugin is optional in web/test environments.
    }
  }
}

export async function onKeyboardChange(
  callback: (open: boolean, height: number) => void,
): Promise<() => void> {
  if (!isNative()) return () => {}
  try {
    const { Keyboard } = await import('@capacitor/keyboard')
    const handles = await Promise.all([
      Keyboard.addListener('keyboardWillShow', ({ keyboardHeight }) => callback(keyboardHeight > 0, keyboardHeight)),
      Keyboard.addListener('keyboardDidShow', ({ keyboardHeight }) => callback(keyboardHeight > 0, keyboardHeight)),
      Keyboard.addListener('keyboardWillHide', () => callback(false, 0)),
      Keyboard.addListener('keyboardDidHide', () => callback(false, 0)),
    ])
    return () => {
      for (const handle of handles) void handle.remove()
    }
  } catch {
    return () => {}
  }
}

/**
 * A screen that sits outside the router — the intro, so far — can claim the
 * hardware back button while it is up. Returning true means "handled"; false
 * lets the press fall through to normal history navigation.
 *
 * Kept as a single slot rather than a stack: only one such screen is ever
 * mounted at a time, and a stack would invite the bug where a screen that
 * forgot to unregister keeps swallowing every press after it is gone.
 */
let backInterceptor: (() => boolean) | null = null
let navigationBackHandler: (() => boolean) | null = null
let nativeOverlayOpen = false
let navigationGesturesPlugin: {
  setOverlayOpen(options: { open: boolean }): Promise<void>
} | null = null

function getNavigationGestures() {
  if (!navigationGesturesPlugin) {
    navigationGesturesPlugin = registerPlugin<{
      setOverlayOpen(options: { open: boolean }): Promise<void>
    }>('MizanNavigationGestures')
  }
  return navigationGesturesPlugin
}

export function setNativeOverlayOpen(open: boolean): void {
  if (nativeOverlayOpen === open) return
  nativeOverlayOpen = open
  if (Capacitor.getPlatform() === 'ios') {
    void getNavigationGestures().setOverlayOpen({ open }).catch(() => {})
  }
}

export function setNavigationBackHandler(handler: (() => boolean) | null): void {
  navigationBackHandler = handler
}

export function setBackInterceptor(handler: (() => boolean) | null): void {
  backInterceptor = handler
}

/**
 * Maps the Android hardware back button through a single deterministic handler:
 * blocking gate interceptor -> active overlay/sheet stack -> route stack -> exit.
 * A no-op on web, where there is no hardware back button.
 */
export async function initNativeShell(): Promise<() => void> {
  if (!isNative()) return () => {}

  const { App: CapacitorApp } = await import('@capacitor/app')
  const listener = await CapacitorApp.addListener('backButton', () => {
    if (backInterceptor?.()) return
    if (navigationBackHandler?.()) return
    void CapacitorApp.exitApp()
  })

  return () => {
    void listener.remove()
  }
}

/**
 * Reveals the app behind the splash screen. Called once local data has
 * actually hydrated rather than on mount, so the splash never hands off to a
 * bare loading skeleton for the (usually sub-100ms, occasionally not) time
 * IndexedDB takes to answer.
 */
export async function hideSplashScreen(): Promise<void> {
  if (!isNative()) return
  const { SplashScreen } = await import('@capacitor/splash-screen')
  await SplashScreen.hide()
}

/**
 * Fires when Android sends the app to the background — the app-switcher, the
 * lock screen, another app opening on top. The one caller (see `App.tsx`)
 * uses it to re-arm the PIN lock, the same way a phone's own lock screen
 * would: stepping away should not leave a finance app sitting open. A no-op
 * on web, where there is no equivalent notion of "backgrounded".
 */
export async function onAppBackground(callback: () => void): Promise<() => void> {
  if (!isNative()) return () => {}

  const { App: CapacitorApp } = await import('@capacitor/app')
  const listener = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) callback()
  })

  return () => {
    void listener.remove()
  }
}
