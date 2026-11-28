import {
  createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState,
  useSyncExternalStore, type ReactNode,
} from 'react'
import {
  closeFlowHistoryEntry, getNavigationSnapshot, markFlowHistoryClosed, pushFlowHistoryEntry, useNavigationEntry,
} from './navigation'

const mobileQuery = '(max-width: 799px)'
const activeDialog = '.mizan-modal-native[open], .mizan-modal-fallback'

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
  opener: HTMLElement | null
  active: boolean
}

interface FlowContext {
  register: (onBack: () => void) => FlowLayer
  remove: (layer: FlowLayer) => void
  hostMounted: boolean
  setHostMounted: (mounted: boolean) => void
}

const ResponsiveFlowContext = createContext<FlowContext | null>(null)
const FlowLayersContext = createContext<FlowLayer[]>([])

export function ResponsiveFlowProvider({ children }: { children: ReactNode }) {
  const [layers, setLayers] = useState<FlowLayer[]>([])
  const [hostMounted, setHostMounted] = useState(false)
  const liveLayers = useRef(new Map<string, FlowLayer>())
  const register = useCallback((onBack: () => void) => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const id = pushFlowHistoryEntry([...liveLayers.current.keys()])
    const target = document.createElement('div')
    target.className = 'workspace-flow-layer'
    target.tabIndex = -1
    const layer = { id, target, opener, onBack, active: true }
    liveLayers.current.set(id, layer)
    setLayers(previous => [...previous, layer])
    return layer
  }, [])
  const remove = useCallback((layer: FlowLayer) => {
    const shouldClose = layer.active
    layer.active = false
    markFlowHistoryClosed(layer.id)
    liveLayers.current.delete(layer.id)
    setLayers(previous => previous.filter(item => item.id !== layer.id))
    if (shouldClose) {
      queueMicrotask(() => closeFlowHistoryEntry(layer.id))
    }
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
    if (!open || !mobile || !hosted || !register || !remove) return
    const next = register(() => onBackRef.current())
    setLayer(next)
    return () => remove(next)
  }, [open, mobile, hosted, register, remove])

  const requestBack = useCallback(() => {
    if (layer?.active) closeFlowHistoryEntry(layer.id)
    else if (!mobile) onBackRef.current()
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
    for (const layer of [...layers].reverse()) {
      const isTop = top?.id === layer.id
      const inHistory = entry.flowIds.includes(layer.id)
      if (inHistory && layer.active) {
        if (layer.target.parentElement !== mount) {
          layer.target.toggleAttribute('data-enter', isTop)
          mount.append(layer.target)
        }
        layer.target.toggleAttribute('data-active', isTop)
        layer.target.toggleAttribute('inert', !isTop)
      } else {
        layer.target.remove()
        if (!layer.active) continue
        layer.active = false
        markFlowHistoryClosed(layer.id)
        layer.onBack()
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
      const { flowIds } = getNavigationSnapshot()
      if (flowIds[flowIds.length - 1] !== top.id) return
      event.preventDefault()
      closeFlowHistoryEntry(top.id)
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [top])

  return <div className="workspace-flow-host" ref={host} />
}
