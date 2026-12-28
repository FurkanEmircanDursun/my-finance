import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
import type { PaywallTrigger } from '../billing/types'
import { hapticTap } from '../platform/haptics'
import { Button } from './primitives'

/**
 * Editorial lock wrapper for Neta Pro instruments.
 * Renders children with zero wrapper overhead when unlocked.
 */
export function ProGate({
  locked,
  title,
  summary,
  metricHint,
  trigger,
  onUnlock,
  children,
}: {
  locked: boolean
  title: string
  summary: string
  /** Optional privacy-safe factual hint (e.g. detected item count) for "Show, Don't Just Tell". */
  metricHint?: string
  trigger: PaywallTrigger
  onUnlock: (trigger: PaywallTrigger) => void
  children: ReactNode
}) {
  if (!locked) return <>{children}</>
  return (
    <div className="neta-surface flex flex-col items-start gap-3 p-5" role="region" aria-label={title}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border border-line bg-sunken px-2.5 py-1 text-label font-medium text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
          <Lock size={12} aria-hidden="true" />
          Neta Pro
        </span>
        {metricHint && (
          <span className="text-label font-medium text-accent-text">{metricHint}</span>
        )}
      </div>
      <div>
        <h3 className="text-title font-semibold text-ink [text-wrap:balance]">{title}</h3>
        <p className="mt-1 text-body text-muted">{summary}</p>
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={() => {
          hapticTap()
          onUnlock(trigger)
        }}
      >
        Neta Pro’yu incele
      </Button>
    </div>
  )
}
