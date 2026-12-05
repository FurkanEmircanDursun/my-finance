import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState,
  useSyncExternalStore, type ReactNode,
} from 'react'
import {
  navigationOpener, pushOverlay, removeOverlay, topOverlayId, useNavigationEntry,
} from './navigation'
import { hapticTap } from '../platform/haptics'

const mobileQuery = '(max-width: 799px)'
const activeDialog = '.mizan-modal-native[open], .mizan-modal-fallback'
const SHEET_EXIT_MS = 190
const SHEET_EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

function subscribeToLayout(callback: () => void) {
  const media = window.matchMedia(mobileQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

export function useMobileWorkspace() {
  return useSyncExternalStore(subscribeToLayout, () => window.matchMedia(mobileQuery).matches)
}

interface FlowLayer {
  id: string
  target: HTMLDivElement
  onBack: () => void
  requestClose: (immediate?: boolean) => void
  opener: HTMLElement | null
  active: boolean
  dismissing: boolean
}

interface FlowContext {
  register: (onBack: () => void) => FlowLayer
  remove: (layer: FlowLayer) => void
  hostMounted: boolean
  setHostMounted: (mounted: boolean) => void
}

const ResponsiveFlowContext = createContext<FlowContext | null>(null)
const FlowLayersContext = createContext<FlowLayer[]>([])

function animateLayerExit(target: HTMLDivElement, onDone: () => void) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const panel = target.querySelector<HTMLElement>('[data-flow-screen]')
  if (reduced || !target.animate) {
    onDone()
    return
  }
  target.setAttribute('data-dismissing', '')
  const animations: Animation[] = [
    target.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: SHEET_EXIT_MS,
      easing: 'ease-out',
      fill: 'forwards',
    }),
  ]
  if (panel?.animate) {
    const startTransform = panel.style.transform || 'translateY(0px)'
    animations.push(
      panel.animate(
        [{ transform: startTransform }, { transform: 'translateY(100%)' }],
        { duration: SHEET_EXIT_MS, easing: SHEET_EASE, fill: 'forwards' },
      ),
    )
  }
  let finished = false
  const settle = () => {
    if (finished) return
    finished = true
    onDone()
  }
  const guard = window.setTimeout(settle, SHEET_EXIT_MS + 60)
  void Promise.all(animations.map((anim) => anim.finished.catch(() => {}))).then(() => {
    window.clearTimeout(guard)
    settle()
  })
}

export function ResponsiveFlowProvider({ children }: { children: ReactNode }) {
  const [layers, setLayers] = useState<FlowLayer[]>([])
  const [hostMounted, setHostMounted] = useState(false)
  const liveLayers = useRef(new Map<string, FlowLayer>())

  const finalizeClose = useCallback((layer: FlowLayer) => {
    if (!layer.active) return
    layer.active = false
    layer.dismissing = false
    liveLayers.current.delete(layer.id)
    removeOverlay(layer.id)
    setLayers(previous => previous.filter(item => item.id !== layer.id))
    layer.onBack()
  }, [])

  const register = useCallback((onBack: () => void) => {
    const opener = navigationOpener()
    const target = document.createElement('div')
    target.className = 'workspace-flow-layer'
    target.tabIndex = -1

    let layer!: FlowLayer
    const requestClose = (immediate = false) => {
      if (!layer.active) return
      if (immediate) {
        finalizeClose(layer)
        return
      }
      if (layer.dismissing) return
      layer.dismissing = true
      animateLayerExit(target, () => finalizeClose(layer))
    }

    const id = pushOverlay('flow', requestClose)
    layer = { id, target, opener, onBack, requestClose, active: true, dismissing: false }
    liveLayers.current.set(id, layer)
    setLayers(previous => [...previous, layer])
    return layer
  }, [finalizeClose])

  const remove = useCallback((layer: FlowLayer) => {
    if (!layer.active) return
    layer.active = false
    layer.dismissing = false
    liveLayers.current.delete(layer.id)
    removeOverlay(layer.id)
    setLayers(previous => previous.filter(item => item.id !== layer.id))
  }, [])

  const value = useMemo(
    () => ({ register, remove, hostMounted, setHostMounted }),
    [register, remove, hostMounted],
  )

  return (
    <ResponsiveFlowContext.Provider value={value}>
      <FlowLayersContext.Provider value={layers}>{children}</FlowLayersContext.Provider>
    </ResponsiveFlowContext.Provider>
  )
}

interface UseFlow {
  open: boolean
  onBack: () => void
}

export function useResponsiveFlow({ open, onBack }: UseFlow) {
  const context = useContext(ResponsiveFlowContext)
  const mobile = useMobileWorkspace()
  const hosted = context?.hostMounted ?? false
  const register = context?.register
  const remove = context?.remove
  const onBackRef = useRef(onBack)
  onBackRef.current = onBack
  const [layer, setLayer] = useState<FlowLayer | null>(null)

  useLayoutEffect(() => {
    if (!open || !mobile || !hosted || !register || !remove) {
      setLayer(null)
      return
    }
    const next = register(() => onBackRef.current())
    setLayer(next)
    return () => {
      remove(next)
      setLayer(null)
    }
  }, [open, mobile, hosted, register, remove])

  const requestBack = useCallback(() => {
    if (layer?.active) {
      hapticTap()
      layer.requestClose(false)
    } else if (!mobile) {
      onBackRef.current()
    }
  }, [layer, mobile])

  return { mobile, hosted, target: open && mobile && hosted && layer?.active ? layer.target : null, requestBack }
}

export function useHasMobileFlow() {
  const layers = useContext(FlowLayersContext)
  const current = useNavigationEntry()
  return layers.some(layer => layer.active && current.flowIds.includes(layer.id))
}

export function ResponsiveFlowHost() {
  const context = useContext(ResponsiveFlowContext)
  const host = useRef<HTMLDivElement>(null)
  const previousTop = useRef<FlowLayer | undefined>(undefined)
  const entry = useNavigationEntry()
  const layers = useContext(FlowLayersContext)
  const active = layers.filter(layer => layer.active && entry.flowIds.includes(layer.id))
  const top = active[active.length - 1]
  const setHostMounted = context?.setHostMounted

  useLayoutEffect(() => {
    setHostMounted?.(true)
    return () => setHostMounted?.(false)
  }, [setHostMounted])

  useLayoutEffect(() => {
    const mount = host.current
    if (!mount) return

    const previous = previousTop.current
    const backdropCleanups: Array<() => void> = []

    for (const layer of layers) {
      const isTop = top?.id === layer.id
      const inStack = entry.flowIds.includes(layer.id)
      if (inStack && layer.active) {
        if (layer.target.parentElement !== mount) {
          layer.target.toggleAttribute('data-enter', isTop)
          mount.append(layer.target)
        }
        layer.target.toggleAttribute('data-active', isTop)
        layer.target.toggleAttribute('inert', !isTop)
        if (isTop) {
          let pointerId: number | null = null
          const onPointerDown = (event: PointerEvent) => {
            if (event.isPrimary && event.button === 0 && event.target === layer.target) {
              pointerId = event.pointerId
            } else {
              pointerId = null
            }
          }
          const onPointerUp = (event: PointerEvent) => {
            const matched = pointerId === event.pointerId && event.target === layer.target
            pointerId = null
            if (matched) {
              hapticTap()
              layer.requestClose(false)
            }
          }
          const onPointerCancel = () => { pointerId = null }
          layer.target.addEventListener('pointerdown', onPointerDown)
          layer.target.addEventListener('pointerup', onPointerUp)
          layer.target.addEventListener('pointercancel', onPointerCancel)
          backdropCleanups.push(() => {
            layer.target.removeEventListener('pointerdown', onPointerDown)
            layer.target.removeEventListener('pointerup', onPointerUp)
            layer.target.removeEventListener('pointercancel', onPointerCancel)
          })
        }
      } else {
        layer.target.remove()
      }
    }

    if (top?.id !== previous?.id) {
      const opener = previous && !entry.flowIds.includes(previous.id) ? previous.opener : null
      previousTop.current = top
      requestAnimationFrame(() => {
        if (previousTop.current !== top) return
        if (opener?.isConnected && !opener.closest('[inert], [hidden]')) {
          opener.focus({ preventScroll: true })
        } else if (top) {
          const focus = top.target.querySelector<HTMLElement>('[data-flow-focus]') ?? top.target
          focus.focus({ preventScroll: true })
        }
      })
    }

    return () => {
      for (const cleanup of backdropCleanups) cleanup()
    }
  }, [entry.flowIds, layers, top])

  useLayoutEffect(() => {
    const mount = host.current
    if (!mount) return
    const targets = new Set(layers.map(layer => layer.target))
    for (const child of mount.children) {
      if (child instanceof HTMLDivElement && !targets.has(child)) child.remove()
    }
  }, [layers])

  useLayoutEffect(() => {
    if (!top) return
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector(activeDialog)) return
      if (topOverlayId() !== top.id) return
      event.preventDefault()
      hapticTap()
      top.requestClose(false)
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [top])

  return <div className="workspace-flow-host" ref={host} />
}
