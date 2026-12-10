import { describe, expect, it } from 'vitest'
import { applySheetDragResistance, projectSheetPosition, shouldDismissSheetDrag } from './Modal'

describe('mobile bottom-sheet drag-to-dismiss physics', () => {
  it('passes downward drag linearly and applies rubber-band damping to upward over-drag', () => {
    expect(applySheetDragResistance(0)).toBe(0)
    expect(applySheetDragResistance(48)).toBe(48)
    expect(applySheetDragResistance(140)).toBe(140)

    const slightUp = applySheetDragResistance(-16)
    const heavyUp = applySheetDragResistance(-100)
    expect(slightUp).toBeLessThan(0)
    expect(heavyUp).toBeLessThan(slightUp)
    expect(Math.abs(heavyUp)).toBeLessThan(30)
  })

  it('dismisses when dragged past distance threshold or flicked quickly downward', () => {
    // Upward or zero drag never dismisses.
    expect(shouldDismissSheetDrag(0, 100, 500)).toBe(false)
    expect(shouldDismissSheetDrag(-80, 50, 500)).toBe(false)

    // Slow shallow pull snaps back instead of dismissing.
    expect(shouldDismissSheetDrag(40, 400, 500)).toBe(false)
    expect(shouldDismissSheetDrag(90, 600, 500)).toBe(false)

    // Dragging past threshold (~120px) dismisses even if slow.
    expect(shouldDismissSheetDrag(125, 700, 500)).toBe(true)

    // Fast downward flick dismisses even with short travel (>= 24px, velocity >= 0.42 px/ms).
    expect(shouldDismissSheetDrag(36, 60, 500)).toBe(true)

    // Tiny accidental tap jitter (< 24px) never dismisses even if brief.
    expect(shouldDismissSheetDrag(12, 16, 500)).toBe(false)

    // Apple momentum projection carries a deliberate late flick across the dismiss threshold.
    expect(projectSheetPosition(32, 0.5)).toBeGreaterThan(250)
    expect(shouldDismissSheetDrag(32, 400, 500, 0.5)).toBe(true)
  })
})
