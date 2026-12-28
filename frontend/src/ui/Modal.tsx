import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, X } from 'lucide-react'
import { clsx } from 'clsx'
import { IconButton } from './primitives'
import { hapticTap, hapticWarn } from '../platform/haptics'
import { FeedbackHost } from './Feedback'
import { useMobileWorkspace, useResponsiveFlow } from '../app/ResponsiveFlowHost'
import { pushOverlay, removeOverlay, topOverlayId } from '../app/navigation'
import './modal.css'

const FOCUSABLE = 'button, [href], input:not([type="hidden"]), select, textarea, [tabindex]'
const openStack: { layer: HTMLElement; dismiss: () => void }[] = []
const legacyInert = new Map<HTMLElement, { ariaHidden: string | null; inert: boolean }>()
const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const MODAL_EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const SHEET_SPRING_EASE = 'linear(0, 0.44 14%, 0.96 34%, 1.03 52%, 0.99 74%, 1)'
const SHEET_DISMISS_VELOCITY = 0.42
const SHEET_DRAG_START_PX = 6
const APPLE_DECELERATION_RATE = 0.998

function availableControls(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(element =>
    !element.matches(':disabled, [hidden], [tabindex="-1"]'),
  )
}

function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (value: T | null) => {
    for (const ref of refs) {
      if (!ref) continue
      if (typeof ref === 'function') ref(value)
      else (ref as { current: T | null }).current = value
    }
  }
}

/**
 * Pure gesture math for mobile bottom-sheet drag-to-dismiss, exported for deterministic unit tests.
 * Uses Apple UIScrollView deceleration projection (`project(v, 0.998)`) so natural downward flicks
 * feel physically continuous while preserving LIFO Android back and iOS visualViewport safety.
 */
export function applySheetDragResistance(deltaY: number): number {
  if (deltaY >= 0) return deltaY
  return -Math.sqrt(Math.abs(deltaY)) * 2.5
}

export function projectSheetPosition(
  offsetY: number,
  velocityPxPerMs: number,
  decelerationRate = APPLE_DECELERATION_RATE,
): number {
  const velocityPxPerSec = velocityPxPerMs * 1000
  const projection = (velocityPxPerSec / 1000) * (decelerationRate / (1 - decelerationRate))
  return offsetY + projection
}

export function shouldDismissSheetDrag(
  deltaY: number,
  elapsedMs: number,
  sheetHeight: number,
  releaseVelocityPxPerMs?: number,
): boolean {
  if (deltaY <= 0) return false
  const threshold = Math.min(120, Math.max(64, sheetHeight * 0.26))
  const avgVelocity = deltaY / Math.max(16, elapsedMs)
  const velocity =
    releaseVelocityPxPerMs !== undefined ? Math.max(avgVelocity, releaseVelocityPxPerMs) : avgVelocity
  const projected = projectSheetPosition(deltaY, Math.max(0, velocity))
  const projectedDismissTarget = Math.max(threshold * 1.4, sheetHeight * 0.38)
  return (
    deltaY >= threshold ||
    (deltaY >= 24 && (velocity >= SHEET_DISMISS_VELOCITY || projected >= projectedDismissTarget))
  )
}

function useSheetDragDismiss({
  enabled,
  sheetRef,
  backdropRef,
  onDismiss,
}: {
  enabled: boolean
  sheetRef: RefObject<HTMLElement | null>
  backdropRef?: RefObject<HTMLElement | null>
  onDismiss: () => void
}) {
  const drag = useRef<{
    pointerId: number
    startY: number
    startTime: number
    lastDelta: number
    prevY: number
    prevTime: number
    releaseVelocity: number
    dragging: boolean
    fromInteractive: boolean
  } | null>(null)
  const snapAnimation = useRef<Animation | null>(null)
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  const resetStyles = useCallback(() => {
    const sheet = sheetRef.current
    if (sheet) {
      sheet.style.transform = ''
      sheet.style.willChange = ''
    }
    const backdrop = backdropRef?.current
    if (backdrop) {
      backdrop.style.opacity = ''
    }
  }, [sheetRef, backdropRef])

  useEffect(() => () => {
    snapAnimation.current?.cancel()
  }, [])

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (!enabled || !event.isPrimary || event.button !== 0 || drag.current) return
    const target = event.target instanceof Element ? event.target : null
    const fromInteractive = Boolean(target?.closest('button, a, input, textarea, select, [role="button"]'))
    // Catch mid-flight snap-back cleanly without jumping to 0
    if (snapAnimation.current && sheetRef.current) {
      const computed = window.getComputedStyle(sheetRef.current).transform
      snapAnimation.current.cancel()
      snapAnimation.current = null
      if (computed && computed !== 'none') {
        const match = computed.match(/matrix\([^,]+,[^,]+,[^,]+,[^,]+,[^,]+,\s*([^)]+)\)/)
        const currentY = match ? Number.parseFloat(match[1]) || 0 : 0
        sheetRef.current.style.transform = `translateY(${currentY}px)`
      }
    }
    const now = performance.now()
    drag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startTime: now,
      lastDelta: 0,
      prevY: event.clientY,
      prevTime: now,
      releaseVelocity: 0,
      dragging: false,
      fromInteractive,
    }
  }, [enabled, sheetRef])

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const state = drag.current
    if (!state || state.pointerId !== event.pointerId) return
    const now = performance.now()
    const rawDelta = event.clientY - state.startY
    if (!state.dragging) {
      if (state.fromInteractive && rawDelta < 14) return
      if (Math.abs(rawDelta) < SHEET_DRAG_START_PX) return
      if (rawDelta < 0 && state.fromInteractive) return
      state.dragging = true
      state.startTime = now
      state.prevY = event.clientY
      state.prevTime = now
      snapAnimation.current?.cancel()
      try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* Ignore synthetic pointers. */ }
    }
    const sheet = sheetRef.current
    if (!sheet) return
    const dt = Math.max(4, now - state.prevTime)
    const instVel = (event.clientY - state.prevY) / dt
    state.releaseVelocity = state.releaseVelocity * 0.45 + instVel * 0.55
    state.prevY = event.clientY
    state.prevTime = now

    const damped = applySheetDragResistance(rawDelta)
    state.lastDelta = rawDelta
    sheet.style.willChange = 'transform'
    sheet.style.transform = `translateY(${damped}px)`
    const backdrop = backdropRef?.current
    if (backdrop && rawDelta > 0) {
      const ratio = Math.min(1, rawDelta / Math.max(240, sheet.getBoundingClientRect().height))
      backdrop.style.opacity = String(Math.max(0.18, 1 - ratio * 0.78))
    }
  }, [sheetRef, backdropRef])

  const finishDrag = useCallback((event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    const state = drag.current
    if (!state || state.pointerId !== event.pointerId) return
    drag.current = null
    if (!state.dragging) return
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
    } catch { /* Ignore synthetic pointers. */ }

    const sheet = sheetRef.current
    const elapsed = performance.now() - state.startTime
    const height = sheet?.getBoundingClientRect().height ?? 420
    const recentVel = performance.now() - state.prevTime < 90 ? state.releaseVelocity : 0
    if (!cancelled && shouldDismissSheetDrag(state.lastDelta, elapsed, height, recentVel)) {
      hapticTap()
      onDismissRef.current()
      return
    }

    if (sheet?.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const fromTransform = sheet.style.transform || 'translateY(0px)'
      const snapDuration = Math.min(380, Math.max(220, 240 + Math.min(140, Math.abs(state.lastDelta) * 0.6)))
      const anim = sheet.animate(
        [{ transform: fromTransform }, { transform: 'translateY(0px)' }],
        { duration: snapDuration, easing: SHEET_SPRING_EASE },
      )
      const backdrop = backdropRef?.current
      if (backdrop?.animate && backdrop.style.opacity) {
        backdrop.animate(
          [{ opacity: backdrop.style.opacity }, { opacity: '1' }],
          { duration: 200, easing: MODAL_EASE_OUT },
        )
      }
      snapAnimation.current = anim
      void anim.finished.finally(() => {
        if (snapAnimation.current === anim) snapAnimation.current = null
        resetStyles()
      })
    } else {
      resetStyles()
    }
  }, [sheetRef, backdropRef, resetStyles])

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => finishDrag(event, false),
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => finishDrag(event, true),
  }
}

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'wide' | 'lg'
}

export function Modal({ open, ...props }: ModalProps) {
  return open ? <OpenModal {...props} /> : null
}

export function FlowScreen({ open, onClose, pending, children, description, footer, ...props }: ModalProps & { pending?: ReactNode }) {
  const { mobile, hosted, target, requestBack } = useResponsiveFlow({ open, onBack: onClose })
  const titleId = useId()
  const descriptionId = useId()

  if (!open) return null
  const content = pending == null ? { children, description, footer } : { children: pending }
  if (!mobile || !hosted) return <OpenModal {...props} {...content} onClose={onClose} fullscreen={mobile} />
  if (!target) return null

  return createPortal(
    <FlowPanel
      {...props}
      {...content}
      onBack={requestBack}
      titleId={titleId}
      descriptionId={descriptionId}
      mobileSheet
      backdropElement={target}
    />,
    target,
  )
}

interface FlowPanelProps extends Pick<ModalProps, 'title' | 'description' | 'children' | 'footer'> {
  onBack: () => void
  titleId: string
  descriptionId: string
  panelRef?: Ref<HTMLElement>
  fallback?: boolean
  mobileSheet?: boolean
  backdropElement?: HTMLElement | null
}

function FlowPanel({
  title,
  description,
  children,
  footer,
  onBack,
  titleId,
  descriptionId,
  panelRef,
  fallback,
  mobileSheet = false,
  backdropElement = null,
}: FlowPanelProps) {
  const innerRef = useRef<HTMLElement | null>(null)
  const backdropRef = useRef<HTMLElement | null>(backdropElement)
  backdropRef.current = backdropElement

  useEffect(() => {
    if (mobileSheet) hapticTap()
  }, [mobileSheet])

  const dragHandlers = useSheetDragDismiss({
    enabled: mobileSheet,
    sheetRef: innerRef,
    backdropRef,
    onDismiss: onBack,
  })

  return (
    <section
      ref={mergeRefs(innerRef, panelRef)}
      className="mizan-flow-screen"
      data-flow-screen
      data-mobile-sheet={mobileSheet || undefined}
      role={fallback ? 'dialog' : undefined}
      aria-modal={fallback || undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      tabIndex={fallback ? -1 : undefined}
    >
      {mobileSheet && (
        <div className="mizan-sheet-drag-zone" {...dragHandlers}>
          <div className="mizan-sheet-handle" aria-hidden="true" />
          <header className="mizan-flow-header">
            <IconButton label="Geri dön" onClick={onBack} data-modal-close data-flow-back>
              <ArrowLeft size={20} aria-hidden="true" />
            </IconButton>
            <h1 id={titleId} tabIndex={-1} data-flow-focus>{title}</h1>
          </header>
        </div>
      )}
      {!mobileSheet && (
        <header className="mizan-flow-header">
          <IconButton label="Geri dön" onClick={onBack} data-modal-close data-flow-back>
            <ArrowLeft size={20} aria-hidden="true" />
          </IconButton>
          <h1 id={titleId} tabIndex={-1} data-flow-focus>{title}</h1>
        </header>
      )}
      <div className="mizan-flow-body">
        {description && <p id={descriptionId} className="mizan-flow-description text-body text-muted">{description}</p>}
        {children}
      </div>
      <FeedbackHost />
      {footer && <footer className="mizan-flow-footer">{footer}</footer>}
    </section>
  )
}

function OpenModal({ onClose, title, description, children, footer, size = 'md', fullscreen = false }: Omit<ModalProps, 'open'> & { fullscreen?: boolean }) {
  const mobile = useMobileWorkspace()
  const mobileSheet = mobile && !fullscreen
  const native = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function'
  const nativeLightDismiss = native && 'closedBy' in HTMLDialogElement.prototype
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fallbackRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const openerRef = useRef(document.activeElement as HTMLElement | null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const overlayIdRef = useRef<string | null>(null)

  const closing = useRef(false)
  const exitAnimation = useRef<Animation | null>(null)
  const dismiss = useCallback((immediate = false) => {
    const layer = dialogRef.current ?? fallbackRef.current
    if (closing.current) return
    if (!immediate && openStack[openStack.length - 1]?.layer !== layer) return
    closing.current = true
    const finish = () => {
      dialogRef.current?.close()
      closeRef.current()
    }
    const target = dialogRef.current ?? panelRef.current
    if (immediate || !target?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    layer?.setAttribute('data-dismissing', '')
    const startTransform = panelRef.current?.style.transform || undefined
    const exitKeyframes = mobileSheet
      ? [{ transform: startTransform ?? 'translateY(0px)', opacity: 1 }, { transform: 'translateY(100%)', opacity: 0.92 }]
      : fullscreen
        ? [{ opacity: 1, transform: 'translateY(0px)' }, { opacity: 0, transform: 'translateY(100%)' }]
        : [{ opacity: 1, transform: 'translateY(0px) scale(1)' }, { opacity: 0, transform: 'translateY(6px) scale(.97)' }]
    const animation = target.animate(exitKeyframes, {
      duration: mobileSheet || fullscreen ? 190 : 150,
      easing: mobileSheet || fullscreen ? SHEET_EASE : MODAL_EASE_OUT,
      fill: 'forwards',
    })
    exitAnimation.current = animation
    void animation.finished.then(finish, () => {})
  }, [fullscreen, mobileSheet])

  const dragHandlers = useSheetDragDismiss({
    enabled: mobileSheet,
    sheetRef: panelRef,
    onDismiss: () => dismiss(false),
  })

  useEffect(() => {
    if (mobile) hapticTap()
  }, [mobile])

  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const layer = dialog ?? fallbackRef.current!
    const panel = panelRef.current!
    const item = { layer, dismiss: () => dismiss(false) }
    closing.current = false
    openStack.push(item)
    const overlayId = pushOverlay('modal', (immediate) => dismiss(Boolean(immediate)))
    overlayIdRef.current = overlayId

    const onCloseRequest = () => {
      if (!dialog?.open && !closing.current) {
        closing.current = true
        closeRef.current()
      }
    }

    const controls = availableControls(panel)
    const initial = panel.querySelector<HTMLElement>('[data-modal-initial-focus]:not(:disabled)')
      ?? controls.find(control => !control.hasAttribute('data-modal-close'))
    const typingControl = initial?.matches('input:not([type="checkbox"]):not([type="radio"]), textarea')
    const touch = window.matchMedia('(pointer: coarse)').matches
    const focusTarget = typingControl && touch ? controls[0] : initial ?? controls[0]
    let restoreFallback: (() => void) | undefined

    if (dialog) {
      if (nativeLightDismiss && !fullscreen) dialog.setAttribute('closedby', 'any')
      dialog.addEventListener('close', onCloseRequest)
      const temporaryAutofocus = focusTarget && !focusTarget.hasAttribute('autofocus')
      if (temporaryAutofocus) focusTarget.setAttribute('autofocus', '')
      dialog.showModal()
      if (temporaryAutofocus) focusTarget.removeAttribute('autofocus')
    } else {
      restoreFallback = activateFallback(layer, panel, focusTarget, () => dismiss(false), overlayId)
    }

    const stopViewport = trackViewport(layer)
    return () => {
      stopViewport?.()
      exitAnimation.current?.cancel()
      const wasTop = openStack[openStack.length - 1] === item
      const idx = openStack.indexOf(item)
      if (idx !== -1) openStack.splice(idx, 1)
      if (overlayIdRef.current) {
        removeOverlay(overlayIdRef.current)
        overlayIdRef.current = null
      }
      if (dialog) {
        dialog.removeEventListener('close', onCloseRequest)
        dialog.close()
      } else {
        restoreFallback?.()
        if (wasTop) openerRef.current?.focus({ preventScroll: true })
      }
    }
  }, [dismiss, fullscreen, nativeLightDismiss])

  const backdropPress = useRef<number | null>(null)

  function isBackdrop(event: ReactPointerEvent<HTMLElement>) {
    if (fullscreen || nativeLightDismiss || event.target !== event.currentTarget) return false
    const rect = panelRef.current!.getBoundingClientRect()
    return event.clientX < rect.left || event.clientX > rect.right
      || event.clientY < rect.top || event.clientY > rect.bottom
  }

  const backdropEvents = {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.isPrimary && event.button === 0) backdropPress.current = isBackdrop(event) ? event.pointerId : null
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      const pressedOutside = backdropPress.current === event.pointerId
      backdropPress.current = null
      if (pressedOutside && isBackdrop(event)) {
        if (mobile) hapticTap()
        dismiss(false)
      }
    },
    onPointerCancel: () => { backdropPress.current = null },
  }

  const panel = fullscreen ? (
    <FlowPanel
      title={title}
      description={description}
      footer={footer}
      onBack={() => {
        hapticTap()
        dismiss(false)
      }}
      titleId={titleId}
      descriptionId={descriptionId}
      panelRef={panelRef}
      fallback={!native}
      mobileSheet
    >{children}</FlowPanel>
  ) : (
    <section
      className="mizan-modal-panel"
      ref={panelRef}
      data-mobile-sheet={mobileSheet || undefined}
      role={native ? undefined : 'dialog'}
      aria-modal={native ? undefined : true}
      aria-labelledby={native ? undefined : titleId}
      aria-describedby={!native && description ? descriptionId : undefined}
      tabIndex={native ? undefined : -1}
    >
      <div className={mobileSheet ? 'mizan-sheet-drag-zone' : undefined} {...(mobileSheet ? dragHandlers : undefined)}>
        {mobileSheet && <div className="mizan-sheet-handle" aria-hidden="true" />}
        <header className="mizan-modal-header">
          <div className="min-w-0">
            <h2 id={titleId} className="text-title font-semibold text-ink">{title}</h2>
            {description && <p id={descriptionId} className="mt-1 text-body text-muted">{description}</p>}
          </div>
          <IconButton
            label="Kapat"
            onClick={() => {
              if (mobile) hapticTap()
              dismiss(false)
            }}
            data-modal-close
            className="mizan-modal-close shrink-0"
          >
            <X size={18} aria-hidden="true" />
          </IconButton>
        </header>
      </div>
      <div className="mizan-modal-body">{children}</div>
      <FeedbackHost />
      {footer && <footer className="mizan-modal-footer">{footer}</footer>}
    </section>
  )

  return createPortal(native ? (
    <dialog
      ref={dialogRef}
      className="mizan-modal-native"
      data-modal-size={size}
      data-modal-fullscreen={fullscreen || undefined}
      data-modal-sheet={mobileSheet || undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        if (mobile) hapticTap()
        dismiss(false)
      }}
      {...backdropEvents}
    >{panel}</dialog>
  ) : (
    <div
      ref={fallbackRef}
      className="mizan-modal-fallback"
      data-modal-size={size}
      data-modal-fullscreen={fullscreen || undefined}
      data-modal-sheet={mobileSheet || undefined}
      {...backdropEvents}
    >
      {panel}
    </div>
  ), document.body)
}

/** Older iOS WKWebViews keep the dialog semantics, focus ring and stack behavior. */
function activateFallback(
  layer: HTMLElement,
  panel: HTMLElement,
  initial: HTMLElement | undefined,
  dismiss: () => void,
  overlayId: string,
) {
  const isTop = () => openStack[openStack.length - 1]?.layer === layer && topOverlayId() === overlayId
  if (!panel.contains(document.activeElement)) (initial ?? panel).focus({ preventScroll: true })
  syncLegacyInert()

  const onFocusIn = (event: FocusEvent) => {
    if (isTop() && !panel.contains(event.target as Node)) (initial ?? panel).focus({ preventScroll: true })
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isTop() || event.defaultPrevented) return
    if (event.key === 'Escape') {
      event.preventDefault()
      dismiss()
    } else if (event.key === 'Tab') {
      const items = availableControls(panel).filter(element => element.getClientRects().length)
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!first || (event.shiftKey ? active === first : active === last) || !panel.contains(active)) {
        event.preventDefault()
        const target = (event.shiftKey ? last : first) ?? panel
        target.focus({ preventScroll: true })
      }
    }
  }
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('keydown', onKeyDown)
  return () => {
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('keydown', onKeyDown)
    syncLegacyInert()
  }
}

function syncLegacyInert() {
  const outside = new Set(openStack.slice(0, -1).map(item => item.layer))
  const app = document.getElementById('root')
  if (app && openStack.length) outside.add(app)

  for (const [element, { ariaHidden, inert }] of legacyInert) {
    if (outside.has(element)) continue
    if (ariaHidden === null) element.removeAttribute('aria-hidden')
    else element.setAttribute('aria-hidden', ariaHidden)
    if (!inert) element.removeAttribute('inert')
    legacyInert.delete(element)
  }
  for (const element of outside) {
    if (legacyInert.has(element)) continue
    legacyInert.set(element, { ariaHidden: element.getAttribute('aria-hidden'), inert: element.hasAttribute('inert') })
    element.setAttribute('aria-hidden', 'true')
    element.setAttribute('inert', '')
  }
}

function trackViewport(layer: HTMLElement) {
  const viewport = window.visualViewport
  if (!viewport) return undefined
  let frame = 0
  const update = () => {
    const zoomed = Math.abs(viewport.scale - 1) > 0.01
    const visibleHeight = zoomed ? window.innerHeight : viewport.height
    const visibleTop = zoomed ? 0 : viewport.offsetTop
    const keyboard = zoomed ? 0 : Math.max(0, document.documentElement.clientHeight - visibleHeight - visibleTop)
    layer.style.setProperty('--modal-visible-height', `${Math.round(visibleHeight)}px`)
    layer.style.setProperty('--modal-viewport-bottom', `${Math.round(keyboard)}px`)
  }
  const schedule = () => {
    window.cancelAnimationFrame(frame)
    frame = window.requestAnimationFrame(update)
  }
  update()
  viewport.addEventListener('resize', schedule)
  viewport.addEventListener('scroll', schedule)
  return () => {
    window.cancelAnimationFrame(frame)
    viewport.removeEventListener('resize', schedule)
    viewport.removeEventListener('scroll', schedule)
  }
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Onayla',
  destructive,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            data-modal-initial-focus
            onClick={onCancel}
            className="h-11 rounded-[var(--radius)] border border-line bg-raised px-4 text-body font-semibold text-ink hover:bg-hover"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={() => {
              // A destructive confirmation is the one place a second beat is
              // worth it: the phone should not answer a delete the same way it
              // answers a tab change.
              if (destructive) hapticWarn()
              onConfirm()
            }}
            className={clsx(
              'h-11 rounded-[var(--radius)] px-4 text-body font-semibold text-inverse',
              destructive ? 'bg-negative hover:brightness-110' : 'bg-accent hover:bg-accent-hover',
            )}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-body text-muted">{message}</p>
    </Modal>
  )
}
