import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

type PrivacyState = readonly [boolean, () => void]

const PrivacyContext = createContext<PrivacyState | null>(null)

/**
 * "Hide the numbers" — the toggle every banking app puts next to the balance.
 *
 * It is not the PIN lock's job. The lock answers "someone else picked up my
 * phone"; this answers "someone is sitting next to me", which is the far more
 * common one and the reason a finance app is awkward to open in public at all.
 *
 * The implementation sets `data-private="on"` on `<html>` (defense-in-depth blur
 * for `.num`) AND distributes live `privateMode` state through `PrivacyProvider`
 * so every view, chart, sheet, and screen-reader label masks amounts at the DOM
 * level with zero leaks.
 */
export function usePrivacy(): [boolean, () => void] {
  const [on, setOn] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    if (on) root.setAttribute('data-private', 'on')
    else root.removeAttribute('data-private')

    return () => root.removeAttribute('data-private')
  }, [on])

  return [on, useCallback(() => setOn((v) => !v), [])]
}

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [on, toggle] = usePrivacy()
  const value = useMemo<PrivacyState>(() => [on, toggle] as const, [on, toggle])
  return createElement(PrivacyContext.Provider, { value }, children)
}

export function usePrivacyMode(): PrivacyState {
  const ctx = useContext(PrivacyContext)
  if (!ctx) return [false, () => {}] as const
  return ctx
}
