import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { monthLabel } from '../core/date'
import { money2, moneyCompact, signedPercent } from '../core/money'
import { hapticTap } from '../platform/haptics'
import { MoneyValue } from './MoneyValue'
import { Segmented } from './primitives'

export interface ScrubbingPoint {
  month: string
  income: number | null
  spend: number | null
  netWorth?: number | null
}

/**
 * Pure geometry builder for the Crosshair Scrubbing Cashflow & Net Worth chart.
 * Exported for deterministic unit testing.
 */
export function buildScrubbingGeometry(
  points: readonly ScrubbingPoint[],
  mode: 'cashflow' | 'networth',
  { width = 640, height = 220, padL = 56, padR = 16, padT = 16, padB = 30 } = {},
) {
  if (!points.length) return null
  const values: number[] = []
  for (const p of points) {
    if (mode === 'cashflow') {
      if (p.income !== null) values.push(p.income)
      if (p.spend !== null) values.push(p.spend)
    } else if (p.netWorth !== null && p.netWorth !== undefined) {
      values.push(p.netWorth)
    }
  }
  if (!values.length) return null

  const rawMin = Math.min(0, ...values)
  const rawMax = Math.max(...values, 100)
  const span = Math.max(100, rawMax - rawMin)
  const minVal = rawMin < 0 ? rawMin - span * 0.08 : 0
  const maxVal = rawMax + span * 0.12
  const innerW = width - padL - padR
  const innerH = height - padT - padB
  const stepX = points.length > 1 ? innerW / (points.length - 1) : 0

  const xOf = (i: number) => (points.length > 1 ? padL + i * stepX : padL + innerW / 2)
  const yOf = (v: number) => padT + innerH - ((v - minVal) / Math.max(1, maxVal - minVal)) * innerH

  const buildPath = (getter: (p: ScrubbingPoint) => number | null | undefined) => {
    const segments: string[] = []
    let current: Array<{ x: number; y: number }> = []
    const flush = () => {
      if (!current.length) return
      let d = `M ${current[0].x.toFixed(1)} ${current[0].y.toFixed(1)}`
      for (let i = 1; i < current.length; i++) {
        const prev = current[i - 1]
        const cur = current[i]
        const cx = (prev.x + cur.x) / 2
        d += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${cur.y.toFixed(1)}, ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`
      }
      segments.push(d)
      current = []
    }
    points.forEach((pt, idx) => {
      const val = getter(pt)
      if (val === null || val === undefined) {
        flush()
      } else {
        current.push({ x: xOf(idx), y: yOf(val) })
      }
    })
    flush()
    return segments.join(' ')
  }

  const buildArea = (getter: (p: ScrubbingPoint) => number | null | undefined) => {
    const base = yOf(0)
    const parts: string[] = []
    let current: Array<{ x: number; y: number }> = []
    const flush = () => {
      if (current.length < 2) {
        current = []
        return
      }
      let d = `M ${current[0].x.toFixed(1)} ${base.toFixed(1)} L ${current[0].x.toFixed(1)} ${current[0].y.toFixed(1)}`
      for (let i = 1; i < current.length; i++) {
        const prev = current[i - 1]
        const cur = current[i]
        const cx = (prev.x + cur.x) / 2
        d += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${cur.y.toFixed(1)}, ${cur.x.toFixed(1)} ${cur.y.toFixed(1)}`
      }
      d += ` L ${current[current.length - 1].x.toFixed(1)} ${base.toFixed(1)} Z`
      parts.push(d)
      current = []
    }
    points.forEach((pt, idx) => {
      const val = getter(pt)
      if (val === null || val === undefined) flush()
      else current.push({ x: xOf(idx), y: yOf(val) })
    })
    flush()
    return parts.join(' ')
  }

  const yTicks = [0, 0.33, 0.66, 1].map((t) => {
    const value = Math.round(minVal + (maxVal - minVal) * t)
    return { value, y: yOf(value) }
  })

  return {
    width,
    height,
    padL,
    padR,
    padT,
    padB,
    yTicks,
    zeroY: yOf(0),
    coords: points.map((p, idx) => ({
      ...p,
      index: idx,
      x: xOf(idx),
      incomeY: p.income !== null ? yOf(p.income) : null,
      spendY: p.spend !== null ? yOf(p.spend) : null,
      netWorthY: p.netWorth !== null && p.netWorth !== undefined ? yOf(p.netWorth) : null,
    })),
    incomePath: mode === 'cashflow' ? buildPath((p) => p.income) : '',
    incomeArea: mode === 'cashflow' ? buildArea((p) => p.income) : '',
    spendPath: mode === 'cashflow' ? buildPath((p) => p.spend) : '',
    spendArea: mode === 'cashflow' ? buildArea((p) => p.spend) : '',
    netWorthPath: mode === 'networth' ? buildPath((p) => p.netWorth) : '',
    netWorthArea: mode === 'networth' ? buildArea((p) => p.netWorth) : '',
  }
}

export function ScrubbingCashflowChart({
  points,
  privateMode = false,
  className = '',
}: {
  points: readonly ScrubbingPoint[]
  privateMode?: boolean
  className?: string
}) {
  const uid = useId().replace(/:/g, '')
  const svgRef = useRef<SVGSVGElement>(null)
  const hasNetWorth = useMemo(
    () => points.some((p) => p.netWorth !== null && p.netWorth !== undefined),
    [points],
  )
  const [mode, setMode] = useState<'cashflow' | 'networth'>('cashflow')
  const effectiveMode = mode === 'networth' && hasNetWorth ? 'networth' : 'cashflow'
  const [scrubIndex, setScrubIndex] = useState<number | null>(null)
  const lastHapticIdx = useRef<number | null>(null)

  const geom = useMemo(
    () => buildScrubbingGeometry(points, effectiveMode),
    [points, effectiveMode],
  )

  const defaultIndex = useMemo(() => {
    for (let i = points.length - 1; i >= 0; i--) {
      if (effectiveMode === 'networth') {
        if (points[i].netWorth !== null && points[i].netWorth !== undefined) return i
      } else if (points[i].spend !== null || points[i].income !== null) {
        return i
      }
    }
    return Math.max(0, points.length - 1)
  }, [points, effectiveMode])

  const activeIdx =
    scrubIndex !== null && scrubIndex >= 0 && scrubIndex < points.length
      ? scrubIndex
      : defaultIndex

  const stepToIndex = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(points.length - 1, next))
      if (clamped !== lastHapticIdx.current) {
        lastHapticIdx.current = clamped
        hapticTap()
      }
      setScrubIndex(clamped)
    },
    [points.length],
  )

  const handlePointer = useCallback(
    (event: PointerEvent<SVGSVGElement>) => {
      if (!geom || !svgRef.current) return
      const rect = svgRef.current.getBoundingClientRect()
      if (rect.width <= 0) return
      const svgX = ((event.clientX - rect.left) / rect.width) * geom.width
      let nearest = 0
      let minDist = Infinity
      for (let i = 0; i < geom.coords.length; i++) {
        const d = Math.abs(geom.coords[i].x - svgX)
        if (d < minDist) {
          minDist = d
          nearest = i
        }
      }
      stepToIndex(nearest)
    },
    [geom, stepToIndex],
  )

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (!points.length) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      stepToIndex(activeIdx - 1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      stepToIndex(activeIdx + 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      stepToIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      stepToIndex(points.length - 1)
    }
  }

  const active = geom ? geom.coords[activeIdx] : null
  const prev = geom && activeIdx > 0 ? geom.coords[activeIdx - 1] : null

  const activeSpend = active ? active.spend : null
  const activeIncome = active ? active.income : null
  const activeNetWorth = active?.netWorth ?? null
  const activeResidual =
    activeIncome !== null && activeSpend !== null ? activeIncome - activeSpend : null

  const deltaPct = useMemo(() => {
    if (!prev) return null
    if (effectiveMode === 'networth') {
      if (activeNetWorth === null || prev.netWorth === null || prev.netWorth === undefined || prev.netWorth <= 0) {
        return null
      }
      return ((activeNetWorth - prev.netWorth) / prev.netWorth) * 100
    }
    if (activeSpend === null || prev.spend === null || prev.spend <= 0) return null
    return ((activeSpend - prev.spend) / prev.spend) * 100
  }, [prev, effectiveMode, activeNetWorth, activeSpend])

  if (!geom || !active) {
    return (
      <p className="py-6 text-label text-muted">
        İlk kayıtlarından sonra sürüklenebilir aylık akış grafiğin burada görünür.
      </p>
    )
  }

  const labelStep = Math.max(1, Math.ceil(geom.coords.length / 7))

  return (
    <div
      className={`mizan-scrub-chart ${className}`.trim()}
      data-private={privateMode ? 'true' : undefined}
    >
      <div className="mizan-scrub-chart__head">
        <div className="mizan-scrub-chart__readout" aria-live="polite">
          <div className="mizan-scrub-chart__period">
            <span>{monthLabel(active.month)}</span>
            {deltaPct !== null && (
              <span
                className={`mizan-scrub-chart__delta num ${
                  effectiveMode === 'networth'
                    ? deltaPct >= 0
                      ? 'is-pos'
                      : 'is-neg'
                    : deltaPct <= 0
                      ? 'is-pos'
                      : 'is-neg'
                }`}
              >
                {privateMode ? '••%' : signedPercent(deltaPct)}
              </span>
            )}
          </div>

          {effectiveMode === 'cashflow' ? (
            <div className="mizan-scrub-chart__figures">
              <div className="mizan-scrub-chart__metric">
                <i style={{ background: 'var(--series-spend)' }} aria-hidden="true" />
                <span>Harcama</span>
                <strong className="num text-ink">
                  {activeSpend === null ? (
                    '—'
                  ) : (
                    <MoneyValue value={activeSpend} duration={260} privateMode={privateMode} />
                  )}
                </strong>
              </div>
              {activeIncome !== null && (
                <div className="mizan-scrub-chart__metric">
                  <i style={{ background: 'var(--series-income)' }} aria-hidden="true" />
                  <span>Gelir</span>
                  <strong className="num text-positive">
                    <MoneyValue value={activeIncome} duration={260} privateMode={privateMode} />
                  </strong>
                </div>
              )}
              {activeResidual !== null && (
                <div className="mizan-scrub-chart__metric">
                  <span>Kalan</span>
                  <strong className={`num ${activeResidual >= 0 ? 'text-positive' : 'text-negative'}`}>
                    <MoneyValue value={activeResidual} sign duration={260} privateMode={privateMode} />
                  </strong>
                </div>
              )}
            </div>
          ) : (
            <div className="mizan-scrub-chart__figures">
              <div className="mizan-scrub-chart__metric">
                <i style={{ background: 'var(--gold)' }} aria-hidden="true" />
                <span>Gözlemlenen portföy</span>
                <strong className="num text-ink">
                  {activeNetWorth === null ? (
                    '—'
                  ) : (
                    <MoneyValue value={activeNetWorth} duration={260} privateMode={privateMode} />
                  )}
                </strong>
              </div>
            </div>
          )}
        </div>

        {hasNetWorth && (
          <Segmented
            value={effectiveMode}
            onChange={(next) => {
              hapticTap()
              setMode(next)
            }}
            options={[
              { value: 'cashflow', label: 'Nakit Akışı' },
              { value: 'networth', label: 'Net Değer' },
            ]}
          />
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${geom.width} ${geom.height}`}
        className="mizan-scrub-chart__svg"
        role="slider"
        tabIndex={0}
        aria-label={
          effectiveMode === 'cashflow'
            ? 'Aylık gelir ve harcama sürükleme grafiği. Aylar arasında gezmek için sol ve sağ ok tuşlarını kullan.'
            : 'Aylık portföy net değer grafiği. Aylar arasında gezmek için sol ve sağ ok tuşlarını kullan.'
        }
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={activeIdx + 1}
        aria-valuetext={
          privateMode
            ? `${monthLabel(active.month)}, tutar gizli`
            : effectiveMode === 'cashflow'
              ? `${monthLabel(active.month)}, harcama ${activeSpend !== null ? money2(activeSpend) : 'kayıt yok'}${activeIncome !== null ? `, gelir ${money2(activeIncome)}` : ''}`
              : `${monthLabel(active.month)}, portföy ${activeNetWorth !== null ? money2(activeNetWorth) : 'kayıt yok'}`
        }
        onPointerDown={(e) => {
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
          } catch {
            /* Ignore synthetic pointer capture errors. */
          }
          handlePointer(e)
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') handlePointer(e)
        }}
        onPointerLeave={() => setScrubIndex(null)}
        onKeyDown={handleKeyDown}
      >
        <defs>
          <linearGradient id={`sc-sp-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-spend)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--series-spend)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`sc-in-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-income)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--series-income)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`sc-nw-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--gold)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--gold)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + Y ticks */}
        {geom.yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={geom.padL}
              y1={tick.y}
              x2={geom.width - geom.padR}
              y2={tick.y}
              stroke="var(--grid)"
              strokeDasharray="3 5"
            />
            <text
              x={geom.padL - 8}
              y={tick.y + 3.5}
              textAnchor="end"
              className="mizan-scrub-chart__axis num"
            >
              {privateMode ? '••' : moneyCompact(tick.value)}
            </text>
          </g>
        ))}

        {/* Areas & strokes */}
        {effectiveMode === 'cashflow' ? (
          <>
            {geom.incomeArea && <path d={geom.incomeArea} fill={`url(#sc-in-${uid})`} />}
            {geom.spendArea && <path d={geom.spendArea} fill={`url(#sc-sp-${uid})`} />}
            {geom.incomePath && (
              <path
                d={geom.incomePath}
                fill="none"
                stroke="var(--series-income)"
                strokeWidth="2.1"
                strokeDasharray="6 4"
                strokeLinecap="round"
              />
            )}
            {geom.spendPath && (
              <path
                d={geom.spendPath}
                fill="none"
                stroke="var(--series-spend)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </>
        ) : (
          <>
            {geom.netWorthArea && <path d={geom.netWorthArea} fill={`url(#sc-nw-${uid})`} />}
            {geom.netWorthPath && (
              <path
                d={geom.netWorthPath}
                fill="none"
                stroke="var(--gold)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            )}
          </>
        )}

        {/* Active vertical crosshair */}
        <line
          x1={active.x}
          y1={geom.padT}
          x2={active.x}
          y2={geom.height - geom.padB}
          stroke="var(--line-strong)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Active markers */}
        {effectiveMode === 'cashflow' && active.incomeY !== null && (
          <circle
            cx={active.x}
            cy={active.incomeY}
            r="5"
            fill="var(--series-income)"
            stroke="var(--bg-raised)"
            strokeWidth="2"
          />
        )}
        {effectiveMode === 'cashflow' && active.spendY !== null && (
          <circle
            cx={active.x}
            cy={active.spendY}
            r="5.5"
            fill="var(--series-spend)"
            stroke="var(--bg-raised)"
            strokeWidth="2"
          />
        )}
        {effectiveMode === 'networth' && active.netWorthY !== null && (
          <circle
            cx={active.x}
            cy={active.netWorthY}
            r="5.5"
            fill="var(--gold)"
            stroke="var(--bg-raised)"
            strokeWidth="2"
          />
        )}

        {/* X axis ticks */}
        {geom.coords.map((pt, idx) => {
          const show = idx % labelStep === 0 || idx === geom.coords.length - 1
          if (!show) return null
          return (
            <text
              key={pt.month}
              x={pt.x}
              y={geom.height - 8}
              textAnchor={idx === 0 ? 'start' : idx === geom.coords.length - 1 ? 'end' : 'middle'}
              className={`mizan-scrub-chart__axis ${idx === activeIdx ? 'is-active' : ''}`}
            >
              {monthLabel(pt.month, true)}
            </text>
          )
        })}
      </svg>

      <details className="mizan-a11y-table">
        <summary>Trend verilerini tablo olarak aç</summary>
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th scope="col">Ay</th>
                {effectiveMode === 'cashflow' ? (
                  <>
                    <th scope="col">Gelir</th>
                    <th scope="col">Net harcama</th>
                  </>
                ) : (
                  <th scope="col">Gözlemlenen portföy</th>
                )}
              </tr>
            </thead>
            <tbody>
              {points.map((pt) => (
                <tr key={pt.month}>
                  <td>{monthLabel(pt.month)}</td>
                  {effectiveMode === 'cashflow' ? (
                    <>
                      <td className="num">
                        {privateMode ? '••••' : pt.income !== null ? money2(pt.income) : '—'}
                      </td>
                      <td className="num">
                        {privateMode ? '••••' : pt.spend !== null ? money2(pt.spend) : '—'}
                      </td>
                    </>
                  ) : (
                    <td className="num">
                      {privateMode
                        ? '••••'
                        : pt.netWorth !== null && pt.netWorth !== undefined
                          ? money2(pt.netWorth)
                          : '—'}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
