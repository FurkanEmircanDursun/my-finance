import { useCallback, useId, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, X } from 'lucide-react'
import { clsx } from 'clsx'
import { IconButton } from './primitives'
import { hapticWarn } from '../platform/haptics'
import { setOverlayBackHandler } from '../platform/native'
import { FeedbackHost } from './Feedback'
import { useResponsiveFlow } from '../app/ResponsiveFlowHost'
import './modal.css'

const FOCUSABLE = 'button, [href], input:not([type="hidden"]), select, textarea, [tabindex]'
const openStack: { layer: HTMLElement; dismiss: () => void }[] = []
const legacyInert = new Map<HTMLElement, { ariaHidden: string | null; inert: boolean }>()

function availableControls(panel: HTMLElement) {
  return [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(element =>
    !element.matches(':disabled, [hidden], [tabindex="-1"]'),
  )
}

function closeTopLayer() {
  const top = openStack[openStack.length - 1]
  if (!top) return false
  top.dismiss()
  return true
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
    <FlowPanel {...props} {...content} onBack={requestBack} titleId={titleId} descriptionId={descriptionId} />,
    target,
  )
}

interface FlowPanelProps extends Pick<ModalProps, 'title' | 'description' | 'children' | 'footer'> {
  onBack: () => void
  titleId: string
  descriptionId: string
  panelRef?: Ref<HTMLElement>
  fallback?: boolean
}

function FlowPanel({ title, description, children, footer, onBack, titleId, descriptionId, panelRef, fallback }: FlowPanelProps) {
  return (
    <section
      ref={panelRef}
      className="mizan-flow-screen"
      data-flow-screen
      role={fallback ? 'dialog' : undefined}
      aria-modal={fallback || undefined}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      tabIndex={fallback ? -1 : undefined}
    >
      <header className="mizan-flow-header">
        <IconButton label="Geri dön" onClick={onBack} data-modal-close data-flow-back>
          <ArrowLeft size={20} aria-hidden="true" />
        </IconButton>
        <h1 id={titleId} tabIndex={-1} data-flow-focus>{title}</h1>
      </header>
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
  const native = typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function'
  const nativeLightDismiss = native && 'closedBy' in HTMLDialogElement.prototype
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fallbackRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const openerRef = useRef(document.activeElement as HTMLElement | null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  const closing = useRef(false)
  const exitAnimation = useRef<Animation | null>(null)
  const dismiss = useCallback(() => {
    const layer = dialogRef.current ?? fallbackRef.current
    if (closing.current || openStack[openStack.length - 1]?.layer !== layer) return
    closing.current = true
    const finish = () => {
      dialogRef.current?.close()
      closeRef.current()
    }
    const target = dialogRef.current ?? panelRef.current
    if (!target?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish()
      return
    }
    layer?.setAttribute('data-dismissing', '')
    const animation = target.animate(
      { opacity: 0, transform: fullscreen ? 'translateX(18px)' : 'translateY(5px) scale(.98)' },
      { duration: 150, easing: 'ease-out', fill: 'forwards' },
    )
    exitAnimation.current = animation
    void animation.finished.then(finish, () => {})
  }, [fullscreen])
  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const layer = dialog ?? fallbackRef.current!
    const panel = panelRef.current!
    const item = { layer, dismiss }
    closing.current = false
    openStack.push(item)
    setOverlayBackHandler(closeTopLayer)

    const openedAt = window.location.hash
    const onHistoryTraversal = () => {
      if (window.location.hash === openedAt || closing.current) return
      // A real browser history traversal leaves the page that opened this layer.
      closing.current = true
      dialog?.close()
      closeRef.current()
    }
    window.addEventListener('popstate', onHistoryTraversal)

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
      // React only focuses autoFocus props on mount. A closed native dialog
      // needs the real attribute for the browser's initial-focus algorithm.
      const temporaryAutofocus = focusTarget && !focusTarget.hasAttribute('autofocus')
      if (temporaryAutofocus) focusTarget.setAttribute('autofocus', '')
      dialog.showModal()
      if (temporaryAutofocus) focusTarget.removeAttribute('autofocus')
    } else {
      restoreFallback = activateFallback(layer, panel, focusTarget, dismiss)
    }

    const stopViewport = trackViewport(layer)
    return () => {
      window.removeEventListener('popstate', onHistoryTraversal)
      stopViewport?.()
      exitAnimation.current?.cancel()
      const wasTop = openStack[openStack.length - 1] === item
      openStack.splice(openStack.indexOf(item), 1)
      if (!openStack.length) setOverlayBackHandler(null)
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
      if (pressedOutside && isBackdrop(event)) dismiss()
    },
    onPointerCancel: () => { backdropPress.current = null },
  }

  const panel = fullscreen ? (
    <FlowPanel
      title={title}
      description={description}
      footer={footer}
      onBack={dismiss}
      titleId={titleId}
      descriptionId={descriptionId}
      panelRef={panelRef}
      fallback={!native}
    >{children}</FlowPanel>
  ) : (
    <section
      className="mizan-modal-panel"
      ref={panelRef}
      role={native ? undefined : 'dialog'}
      aria-modal={native ? undefined : true}
      aria-labelledby={native ? undefined : titleId}
      aria-describedby={!native && description ? descriptionId : undefined}
      tabIndex={native ? undefined : -1}
    >
      <header className="mizan-modal-header">
        <div className="min-w-0">
          <h2 id={titleId} className="text-title font-semibold text-ink">{title}</h2>
          {description && <p id={descriptionId} className="mt-1 text-body text-muted">{description}</p>}
        </div>
        <IconButton label="Kapat" onClick={dismiss} data-modal-close className="mizan-modal-close shrink-0">
          <X size={18} aria-hidden="true" />
        </IconButton>
      </header>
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
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      {...backdropEvents}
    >{panel}</dialog>
  ) : (
    <div ref={fallbackRef} className="mizan-modal-fallback" data-modal-size={size} data-modal-fullscreen={fullscreen || undefined} {...backdropEvents}>
      {panel}
    </div>
  ), document.body)
}

/** Older iOS WKWebViews keep the dialog semantics, focus ring and stack behavior. */
function activateFallback(layer: HTMLElement, panel: HTMLElement, initial: HTMLElement | undefined, dismiss: () => void) {
  const isTop = () => openStack[openStack.length - 1]?.layer === layer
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
    if (viewport.scale !== 1) return
    const keyboard = Math.max(0, document.documentElement.clientHeight - viewport.height - viewport.offsetTop)
    layer.style.setProperty('--modal-visible-height', `${viewport.height}px`)
    layer.style.setProperty('--modal-viewport-bottom', `${keyboard}px`)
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
