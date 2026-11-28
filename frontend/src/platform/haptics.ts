import { Capacitor, registerPlugin } from '@capacitor/core'
import { isNative } from './index'

type HapticStyle = 'selection' | 'impact' | 'warning'
const iosHaptics = registerPlugin<{ play(options: { style: HapticStyle }): Promise<void> }>('MizanHaptics')
const androidPatterns: Record<HapticStyle, number | number[]> = {
  selection: 8,
  impact: 14,
  warning: [12, 40, 12],
}

function fire(style: HapticStyle): void {
  if (!isNative()) return
  if (Capacitor.getPlatform() === 'ios') {
    void iosHaptics.play({ style }).catch(() => {})
    return
  }
  try { navigator.vibrate?.(androidPatterns[style]) } catch { /* Some Android devices disable vibration. */ }
}

/** A tab, period, or category selection. */
export function hapticTap(): void {
  fire('selection')
}

/** A save, a completed step, or a sheet dismissal. */
export function hapticImpact(): void {
  fire('impact')
}

/** A warning during a destructive operation. */
export function hapticWarn(): void {
  fire('warning')
}
