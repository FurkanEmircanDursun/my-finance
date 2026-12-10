import { useMemo, useState } from 'react'
import { money, money2, moneyCompact } from '../core/money'

export interface WaterfallStep {
  id: string
  label: string
  shortLabel: string
  delta: number
  start: number
  end: number
  kind: 'base' | 'add' | 'sub' | 'total'
}

export function buildWhatIfWaterfallSteps({
  baseSaved,
  portfolioIncluded,
  debtDeducted,
  baseTwelveMonthSavings,
  extraTwelveMonthSavings,
}: {
  baseSaved: number
  portfolioIncluded: number
  debtDeducted: number
  baseTwelveMonthSavings: number
  extraTwelveMonthSavings: number
}): WaterfallStep[] {
  const steps: WaterfallStep[] = []
  let cursor = Math.max(0, baseSaved)

  steps.push({
    id: 'base',
    label: 'Başlangıç nakdi',
    shortLabel: 'Başlangıç',
    delta: cursor,
    start: 0,
    end: cursor,
    kind: 'base',
  })

  if (portfolioIncluded > 0) {
    const next = cursor + portfolioIncluded
    steps.push({
      id: 'portfolio',
      label: 'Varlık portföyü',
      shortLabel: '+Portföy',
      delta: portfolioIncluded,
      start: cursor,
      end: next,
      kind: 'add',
    })
    cursor = next
  }

  if (debtDeducted > 0) {
    const next = Math.max(0, cursor - debtDeducted)
    steps.push({
      id: 'debt',
      label: 'Kart borcu düşümü',
      shortLabel: '−Borç',
      delta: -(cursor - next),
      start: cursor,
      end: next,
      kind: 'sub',
    })
    cursor = next
  }

  if (baseTwelveMonthSavings > 0) {
    const next = cursor + baseTwelveMonthSavings
    steps.push({
      id: 'pace',
      label: '12 ay mevcut tempo',
      shortLabel: '+Tempo',
      delta: baseTwelveMonthSavings,
      start: cursor,
      end: next,
      kind: 'add',
    })
    cursor = next
  }

  if (extraTwelveMonthSavings > 0) {
    const next = cursor + extraTwelveMonthSavings
    steps.push({
      id: 'extra',
      label: '12 ay ek tasarruf',
      shortLabel: '+Ek',
      delta: extraTwelveMonthSavings,
      start: cursor,
      end: next,
      kind: 'add',
    })
    cursor = next
  }

  steps.push({
    id: 'total',
    label: '12 ay sonu toplam',
    shortLabel: '12 Ay Sonu',
    delta: cursor,
    start: 0,
    end: cursor,
    kind: 'total',
  })

  return steps
}

export function WhatIfWaterfallChart({
  baseSaved,
  portfolioIncluded,
  debtDeducted,
  baseTwelveMonthSavings,
  extraTwelveMonthSavings,
  targetAmount,
  privateMode = false,
}: {
  baseSaved: number
  portfolioIncluded: number
  debtDeducted: number
  baseTwelveMonthSavings: number
  extraTwelveMonthSavings: number
  targetAmount: number
  privateMode?: boolean
}) {
  const [focusedId, setFocusedId] = useState<string | null>(null)

  const steps = useMemo(
    () =>
      buildWhatIfWaterfallSteps({
        baseSaved,
        portfolioIncluded,
        debtDeducted,
        baseTwelveMonthSavings,
        extraTwelveMonthSavings,
      }),
    [baseSaved, portfolioIncluded, debtDeducted, baseTwelveMonthSavings, extraTwelveMonthSavings],
  )

  const width = 560
  const height = 196
  const padL = 56
  const padR = 14
  const padT = 22
  const padB = 30
  const innerW = width - padL - padR
  const innerH = height - padT - padB

  const maxVal = Math.max(
    100,
    targetAmount,
    ...steps.map((s) => Math.max(s.start, s.end)),
  ) * 1.12

  const yOf = (v: number) => padT + innerH - (Math.max(0, v) / maxVal) * innerH
  const slotW = innerW / steps.length
  const barW = Math.min(48, Math.max(24, slotW * 0.56))
  const targetY = yOf(targetAmount)

  const focused = steps.find((s) => s.id === focusedId) ?? steps[steps.length - 1]
  const yTicks = [0, 0.5, 1].map((t) => {
    const val = Math.round(maxVal * t)
    return { val, y: yOf(val) }
  })

  const fillFor = (step: WaterfallStep) => {
    if (step.kind === 'base') return 'var(--series-neutral)'
    if (step.kind === 'sub') return 'var(--series-spend)'
    if (step.id === 'portfolio') return 'var(--gold)'
    if (step.kind === 'total') return 'var(--positive)'
    return 'var(--info)'
  }

  return (
    <div className="mizan-waterfall" data-private={privateMode ? 'true' : undefined}>
      <div className="mizan-waterfall__readout" aria-live="polite">
        <span className="text-label font-medium text-muted">{focused.label}</span>
        <strong className="num text-body font-semibold text-ink">
          {privateMode
            ? '••••'
            : focused.kind === 'add' || focused.kind === 'sub'
              ? money(focused.delta, { sign: true })
              : money(focused.end)}
        </strong>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mizan-waterfall__svg"
        role="img"
        aria-label={
          privateMode
            ? '12 aylık tasarruf köprüsü şelale grafiği, tutarlar gizli.'
            : `12 aylık tasarruf köprüsü şelale grafiği: 12 ay sonu tahmini ${money(steps[steps.length - 1].end)}, hedef ${money(targetAmount)}.`
        }
      >
        {yTicks.map((t, idx) => (
          <g key={idx}>
            <line x1={padL} y1={t.y} x2={width - padR} y2={t.y} stroke="var(--grid)" strokeDasharray="3 5" />
            <text x={padL - 8} y={t.y + 3.5} textAnchor="end" className="mizan-scrub-chart__axis num">
              {privateMode ? '••' : moneyCompact(t.val)}
            </text>
          </g>
        ))}

        {/* Target reference line */}
        {targetAmount > 0 && (
          <g>
            <line
              x1={padL}
              y1={targetY}
              x2={width - padR}
              y2={targetY}
              stroke="var(--warning)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={width - padR}
              y={Math.max(12, targetY - 5)}
              textAnchor="end"
              className="mizan-waterfall__target-label num"
            >
              Hedef {privateMode ? '••••' : moneyCompact(targetAmount)}
            </text>
          </g>
        )}

        {/* Waterfall bars & connector hairlines */}
        {steps.map((step, idx) => {
          const cx = padL + idx * slotW + slotW / 2
          const x = cx - barW / 2
          const topVal = Math.max(step.start, step.end)
          const botVal = Math.min(step.start, step.end)
          const yTop = yOf(topVal)
          const yBot = yOf(botVal)
          const barH = Math.max(4, yBot - yTop)
          const next = steps[idx + 1]
          const nextCx = next ? padL + (idx + 1) * slotW + slotW / 2 : null
          const connectorY = yOf(step.end)
          const active = focusedId === step.id

          return (
            <g
              key={step.id}
              tabIndex={0}
              role="button"
              aria-label={
                privateMode
                  ? `${step.label}: gizli`
                  : `${step.label}: ${step.kind === 'add' || step.kind === 'sub' ? money2(step.delta, { sign: true }) : money2(step.end)}`
              }
              onMouseEnter={() => setFocusedId(step.id)}
              onMouseLeave={() => setFocusedId(null)}
              onFocus={() => setFocusedId(step.id)}
              onBlur={() => setFocusedId(null)}
              style={{ cursor: 'pointer' }}
            >
              {next && nextCx !== null && step.kind !== 'total' && (
                <line
                  x1={x + barW}
                  y1={connectorY}
                  x2={nextCx - barW / 2}
                  y2={connectorY}
                  stroke="var(--line-strong)"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
              )}
              <rect
                x={x}
                y={yTop}
                width={barW}
                height={barH}
                rx={5}
                fill={fillFor(step)}
                fillOpacity={focusedId && !active ? 0.45 : 0.92}
              />
              <text
                x={cx}
                y={Math.max(12, yTop - 6)}
                textAnchor="middle"
                className="mizan-waterfall__val num"
              >
                {privateMode
                  ? '••'
                  : step.kind === 'sub'
                    ? `−${moneyCompact(Math.abs(step.delta))}`
                    : step.kind === 'add'
                      ? `+${moneyCompact(step.delta)}`
                      : moneyCompact(step.end)}
              </text>
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className={`mizan-scrub-chart__axis ${active ? 'is-active' : ''}`}
              >
                {step.shortLabel}
              </text>
            </g>
          )
        })}
      </svg>

      <details className="mizan-a11y-table">
        <summary>Senaryo köprüsü verilerini tablo olarak aç</summary>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th scope="col">Adım</th>
                <th scope="col">Etki</th>
                <th scope="col">Kümülatif</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((step) => (
                <tr key={step.id}>
                  <td>{step.label}</td>
                  <td className="num">
                    {privateMode
                      ? '••••'
                      : step.kind === 'add' || step.kind === 'sub'
                        ? money2(step.delta, { sign: true })
                        : money2(step.end)}
                  </td>
                  <td className="num">{privateMode ? '••••' : money2(step.end)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
