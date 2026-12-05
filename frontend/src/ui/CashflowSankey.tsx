import { useId, useMemo, useState } from 'react'
import { clsx } from 'clsx'
import { money, money2, percent } from '../core/money'
import { hapticTap } from '../platform/haptics'
import type { CategoryId } from '../domain/categories'
import './cashflow-sankey.css'

export interface SankeyFlowItem {
  id: string
  label: string
  amount: number
  color: string
  categoryId?: CategoryId
  kind?: 'income' | 'expense' | 'savings' | 'deficit'
}

export interface CashflowSankeyProps {
  inflows: readonly SankeyFlowItem[]
  outflows: readonly SankeyFlowItem[]
  totalLabel?: string
  privateMode?: boolean
  animated?: boolean
  compact?: boolean
  sample?: boolean
  onSelectOutflow?: (item: SankeyFlowItem) => void
  className?: string
}

export interface SankeyGeometryNode extends SankeyFlowItem {
  y: number
  h: number
  share: number
  labelY: number
}

export interface SankeyRibbon {
  id: string
  fromId: string
  toId: string
  path: string
  fromColor: string
  toColor: string
  amount: number
}

export interface SankeyLayout {
  width: number
  height: number
  barWidth: number
  hasSpine: boolean
  leftX: number
  spineX: number
  rightX: number
  total: number
  inflowNodes: SankeyGeometryNode[]
  outflowNodes: SankeyGeometryNode[]
  spineTop: number
  spineHeight: number
  inflowRibbons: SankeyRibbon[]
  outflowRibbons: SankeyRibbon[]
}

/**
 * Pure geometric layout builder for Mizan's Cashflow Sankey.
 * Balances inflows and outflows cleanly and spreads label Y-coordinates
 * so adjacent small categories never overlap.
 */
export function buildSankeyLayout({
  inflows,
  outflows,
  compact = false,
}: {
  inflows: readonly SankeyFlowItem[]
  outflows: readonly SankeyFlowItem[]
  compact?: boolean
}): SankeyLayout | null {
  const validIn = inflows.filter((item) => item.amount > 0)
  const validOut = outflows.filter((item) => item.amount > 0)
  if (!validIn.length || !validOut.length) return null

  const inSum = validIn.reduce((s, item) => s + item.amount, 0)
  const outSum = validOut.reduce((s, item) => s + item.amount, 0)
  const total = Math.max(inSum, outSum)
  if (total <= 0) return null

  const hasSpine = validIn.length > 1
  const width = compact ? 360 : 660
  const barWidth = compact ? 10 : 12
  const padTop = 18
  const padBottom = 18
  const minRowGap = compact ? 10 : 12
  const minLabelStep = compact ? 30 : 34

  const desiredHeight = Math.max(
    compact ? 220 : 256,
    padTop + padBottom + validOut.length * minLabelStep,
  )
  const usableHeight = desiredHeight - padTop - padBottom

  const leftX = compact ? 8 : 12
  const spineX = compact ? 124 : 210
  const rightX = compact ? 204 : 418

  const layoutColumn = (items: readonly SankeyFlowItem[], gap: number): SankeyGeometryNode[] => {
    const sum = items.reduce((s, item) => s + item.amount, 0)
    const totalGap = Math.max(0, items.length - 1) * gap
    const available = Math.max(40, usableHeight - totalGap)
    const minBar = 6

    const rawHeights = items.map((item) => Math.max(minBar, (item.amount / sum) * available))
    const rawTotal = rawHeights.reduce((s, h) => s + h, 0)
    const scale = rawTotal > available ? available / rawTotal : 1

    const nodes: SankeyGeometryNode[] = []
    let cursor = padTop
    const scaledTotal = rawHeights.reduce((s, h) => s + h * scale, 0) + totalGap
    if (scaledTotal < usableHeight) {
      cursor += (usableHeight - scaledTotal) / 2
    }

    for (let i = 0; i < items.length; i += 1) {
      const h = Math.max(4, rawHeights[i] * scale)
      nodes.push({
        ...items[i],
        y: cursor,
        h,
        share: total > 0 ? (items[i].amount / total) * 100 : 0,
        labelY: cursor + h / 2,
      })
      cursor += h + gap
    }

    // Spread label Y-positions top-down & bottom-up so labels never collide
    for (let i = 1; i < nodes.length; i += 1) {
      const minNext = nodes[i - 1].labelY + minLabelStep
      if (nodes[i].labelY < minNext) nodes[i].labelY = minNext
    }
    const maxY = desiredHeight - padBottom - 8
    if (nodes.length > 0 && nodes[nodes.length - 1].labelY > maxY) {
      nodes[nodes.length - 1].labelY = maxY
      for (let i = nodes.length - 2; i >= 0; i -= 1) {
        const maxPrev = nodes[i + 1].labelY - minLabelStep
        if (nodes[i].labelY > maxPrev) nodes[i].labelY = maxPrev
      }
    }

    return nodes
  }

  const inflowNodes = layoutColumn(validIn, minRowGap)
  const outflowNodes = layoutColumn(validOut, minRowGap)

  const spineHeight = Math.max(60, usableHeight * 0.86)
  const spineTop = padTop + (usableHeight - spineHeight) / 2

  const makeRibbonPath = (
    x0: number,
    y0Top: number,
    y0Bot: number,
    x1: number,
    y1Top: number,
    y1Bot: number,
  ) => {
    const cx = (x0 + x1) / 2
    return [
      `M ${x0.toFixed(1)} ${y0Top.toFixed(1)}`,
      `C ${cx.toFixed(1)} ${y0Top.toFixed(1)}, ${cx.toFixed(1)} ${y1Top.toFixed(1)}, ${x1.toFixed(1)} ${y1Top.toFixed(1)}`,
      `L ${x1.toFixed(1)} ${y1Bot.toFixed(1)}`,
      `C ${cx.toFixed(1)} ${y1Bot.toFixed(1)}, ${cx.toFixed(1)} ${y0Bot.toFixed(1)}, ${x0.toFixed(1)} ${y0Bot.toFixed(1)}`,
      'Z',
    ].join(' ')
  }

  const inflowRibbons: SankeyRibbon[] = []
  const outflowRibbons: SankeyRibbon[] = []

  if (hasSpine) {
    let spineCursor = spineTop
    for (const node of inflowNodes) {
      const slice = (node.amount / inSum) * spineHeight
      inflowRibbons.push({
        id: `in-${node.id}`,
        fromId: node.id,
        toId: 'spine',
        path: makeRibbonPath(
          leftX + barWidth,
          node.y,
          node.y + node.h,
          spineX,
          spineCursor,
          spineCursor + slice,
        ),
        fromColor: node.color,
        toColor: '#34D399',
        amount: node.amount,
      })
      spineCursor += slice
    }

    let outSpineCursor = spineTop
    for (const node of outflowNodes) {
      const slice = (node.amount / outSum) * spineHeight
      outflowRibbons.push({
        id: `out-${node.id}`,
        fromId: 'spine',
        toId: node.id,
        path: makeRibbonPath(
          spineX + barWidth,
          outSpineCursor,
          outSpineCursor + slice,
          rightX,
          node.y,
          node.y + node.h,
        ),
        fromColor: '#34D399',
        toColor: node.color,
        amount: node.amount,
      })
      outSpineCursor += slice
    }
  } else {
    const source = inflowNodes[0]
    let sourceCursor = source.y
    for (const node of outflowNodes) {
      const slice = (node.amount / outSum) * source.h
      outflowRibbons.push({
        id: `out-${node.id}`,
        fromId: source.id,
        toId: node.id,
        path: makeRibbonPath(
          leftX + barWidth,
          sourceCursor,
          sourceCursor + slice,
          rightX,
          node.y,
          node.y + node.h,
        ),
        fromColor: source.color,
        toColor: node.color,
        amount: node.amount,
      })
      sourceCursor += slice
    }
  }

  return {
    width,
    height: desiredHeight,
    barWidth,
    hasSpine,
    leftX,
    spineX,
    rightX,
    total,
    inflowNodes,
    outflowNodes,
    spineTop,
    spineHeight,
    inflowRibbons,
    outflowRibbons,
  }
}

/**
 * Helper to derive balanced Sankey inflows & outflows directly from Mizan's Analysis slice.
 */
export function buildMonthlySankeySeries({
  income,
  netSpend,
  categories,
  maxCategories = 5,
}: {
  income: number
  netSpend: number
  categories: ReadonlyArray<{ id: CategoryId; label: string; total: number; color: string }>
  maxCategories?: number
}): { inflows: SankeyFlowItem[]; outflows: SankeyFlowItem[] } {
  const positiveCats = categories.filter((cat) => cat.total > 0)
  const top = positiveCats.slice(0, maxCategories)
  const rest = positiveCats.slice(maxCategories)
  const restTotal = rest.reduce((s, cat) => s + cat.total, 0)

  const outflows: SankeyFlowItem[] = top.map((cat) => ({
    id: cat.id,
    label: cat.label,
    amount: cat.total,
    color: cat.color,
    categoryId: cat.id,
    kind: 'expense',
  }))

  if (restTotal > 0) {
    outflows.push({
      id: 'other-grouped',
      label: `Diğer (${rest.length})`,
      amount: restTotal,
      color: '#7E8796',
      kind: 'expense',
    })
  }

  // Fallback if spend exists without positive category totals
  if (!outflows.length && netSpend > 0) {
    outflows.push({
      id: 'net-spend',
      label: 'Net harcama',
      amount: netSpend,
      color: '#FB7185',
      kind: 'expense',
    })
  }

  const inflows: SankeyFlowItem[] = []
  const outCatSum = outflows.reduce((s, item) => s + item.amount, 0)

  if (income > 0) {
    inflows.push({
      id: 'income',
      label: 'Kaydedilen gelir',
      amount: income,
      color: '#34D399',
      kind: 'income',
    })
    if (income > outCatSum) {
      outflows.push({
        id: 'savings',
        label: 'Gelirden kalan',
        amount: income - outCatSum,
        color: '#34D399',
        kind: 'savings',
      })
    } else if (outCatSum > income) {
      inflows.push({
        id: 'deficit',
        label: 'Gelir üstü harcama',
        amount: outCatSum - income,
        color: '#FB7185',
        kind: 'deficit',
      })
    }
  } else if (outCatSum > 0) {
    inflows.push({
      id: 'total-spend',
      label: 'Toplam harcama',
      amount: outCatSum,
      color: '#9BA3B0',
      kind: 'expense',
    })
  }

  return { inflows, outflows }
}

export function CashflowSankey({
  inflows,
  outflows,
  totalLabel = 'Toplam akış',
  privateMode = false,
  animated = false,
  compact = false,
  sample = false,
  onSelectOutflow,
  className,
}: CashflowSankeyProps) {
  const uid = useId().replace(/:/g, '')
  const [activeId, setActiveId] = useState<string | null>(null)

  const layout = useMemo(
    () => buildSankeyLayout({ inflows, outflows, compact }),
    [inflows, outflows, compact],
  )

  if (!layout) return null

  const activeOutflow = layout.outflowNodes.find((n) => n.id === activeId) ?? null
  const activeInflow = layout.inflowNodes.find((n) => n.id === activeId) ?? null
  const activeNode = activeOutflow ?? activeInflow

  const handleOutflowClick = (node: SankeyGeometryNode) => {
    hapticTap()
    if (onSelectOutflow && node.categoryId) {
      onSelectOutflow(node)
      return
    }
    setActiveId((prev) => (prev === node.id ? null : node.id))
  }

  return (
    <div
      className={clsx(
        'mizan-sankey',
        animated && 'mizan-sankey--animated',
        compact && 'mizan-sankey--compact',
        className,
      )}
    >
      <div className="mizan-sankey__status" aria-live="polite">
        <span className="mizan-sankey__status-label">
          {activeNode ? activeNode.label : totalLabel}
          {sample && <span className="mizan-sankey__sample-tag">Örnek veri</span>}
        </span>
        <span className="mizan-sankey__status-figure mizan-sankey__value num">
          {privateMode ? (
            '••••'
          ) : activeNode ? (
            <>
              {money2(activeNode.amount)}
              <small>%{Math.round(activeNode.share)}</small>
            </>
          ) : (
            money(layout.total)
          )}
        </span>
      </div>

      <div className="mizan-sankey__canvas">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="mizan-sankey__svg"
          role="img"
          aria-label={`${totalLabel}: ${money(layout.total)}`}
        >
          <defs>
            {[...layout.inflowRibbons, ...layout.outflowRibbons].map((ribbon) => (
              <linearGradient
                key={ribbon.id}
                id={`sg-${uid}-${ribbon.id}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor={ribbon.fromColor} stopOpacity="0.46" />
                <stop offset="100%" stopColor={ribbon.toColor} stopOpacity="0.62" />
              </linearGradient>
            ))}
          </defs>

          {/* Inflow ribbons (when multi-inflow spine is present) */}
          <g className="mizan-sankey__ribbons">
            {layout.inflowRibbons.map((ribbon) => {
              const dimmed = activeId !== null && activeId !== ribbon.fromId
              const highlighted = activeId === ribbon.fromId
              return (
                <path
                  key={ribbon.id}
                  d={ribbon.path}
                  fill={`url(#sg-${uid}-${ribbon.id})`}
                  className={clsx(
                    'mizan-sankey__ribbon',
                    dimmed && 'is-dimmed',
                    highlighted && 'is-highlighted',
                  )}
                  onMouseEnter={() => setActiveId(ribbon.fromId)}
                  onMouseLeave={() => setActiveId(null)}
                />
              )
            })}

            {/* Outflow ribbons */}
            {layout.outflowRibbons.map((ribbon) => {
              const dimmed =
                activeId !== null && activeId !== ribbon.toId && activeId !== ribbon.fromId
              const highlighted = activeId === ribbon.toId || activeId === ribbon.fromId
              const node = layout.outflowNodes.find((n) => n.id === ribbon.toId)
              return (
                <path
                  key={ribbon.id}
                  d={ribbon.path}
                  fill={`url(#sg-${uid}-${ribbon.id})`}
                  className={clsx(
                    'mizan-sankey__ribbon',
                    dimmed && 'is-dimmed',
                    highlighted && 'is-highlighted',
                    node?.categoryId && onSelectOutflow && 'is-clickable',
                  )}
                  onMouseEnter={() => setActiveId(ribbon.toId)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => node && handleOutflowClick(node)}
                />
              )
            })}
          </g>

          {/* Left inflow bars */}
          {layout.inflowNodes.map((node) => {
            const dimmed = activeId !== null && activeId !== node.id
            return (
              <g
                key={node.id}
                className={clsx('mizan-sankey__node', dimmed && 'is-dimmed')}
                onMouseEnter={() => setActiveId(node.id)}
                onMouseLeave={() => setActiveId(null)}
              >
                <rect
                  x={layout.leftX}
                  y={node.y}
                  width={layout.barWidth}
                  height={node.h}
                  rx={4}
                  fill={node.color}
                />
                {!compact && (
                  <g transform={`translate(${layout.leftX + layout.barWidth + 10}, ${node.labelY})`}>
                    <text className="mizan-sankey__svg-label" dy="-2">
                      {node.label}
                    </text>
                    <text className="mizan-sankey__svg-amount mizan-sankey__value" dy="14">
                      {privateMode ? '••••' : money(node.amount)}
                    </text>
                  </g>
                )}
              </g>
            )
          })}

          {/* Center equilibrium spine */}
          {layout.hasSpine && (
            <rect
              x={layout.spineX}
              y={layout.spineTop}
              width={layout.barWidth}
              height={layout.spineHeight}
              rx={4}
              fill="var(--positive)"
              className="mizan-sankey__spine"
            />
          )}

          {/* Right outflow bars + crisp right-aligned legend labels */}
          {layout.outflowNodes.map((node) => {
            const dimmed = activeId !== null && activeId !== node.id
            const interactive = Boolean(onSelectOutflow && node.categoryId)
            return (
              <g
                key={node.id}
                className={clsx(
                  'mizan-sankey__node',
                  dimmed && 'is-dimmed',
                  interactive && 'is-clickable',
                )}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={`${node.label}: ${privateMode ? 'gizli' : money2(node.amount)} (${percent(node.share)})`}
                onMouseEnter={() => setActiveId(node.id)}
                onMouseLeave={() => setActiveId(null)}
                onFocus={() => setActiveId(node.id)}
                onBlur={() => setActiveId(null)}
                onClick={() => handleOutflowClick(node)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    handleOutflowClick(node)
                  }
                }}
              >
                <rect
                  x={layout.rightX}
                  y={node.y}
                  width={layout.barWidth}
                  height={node.h}
                  rx={4}
                  fill={node.color}
                />
                <g transform={`translate(${layout.rightX + layout.barWidth + 10}, ${node.labelY})`}>
                  <text className="mizan-sankey__svg-label" dy="-1">
                    {node.label.length > (compact ? 14 : 20)
                      ? `${node.label.slice(0, compact ? 13 : 19)}…`
                      : node.label}
                  </text>
                  <text className="mizan-sankey__svg-amount mizan-sankey__value" dy="14">
                    {privateMode ? '••••' : `${money(node.amount)} · %${Math.round(node.share)}`}
                  </text>
                </g>
              </g>
            )
          })}
        </svg>
      </div>

      {/* Interactive hairline legend chips for effortless thumb tapping on mobile */}
      {compact && (
        <ul className="mizan-sankey__pills" aria-label="Akış kırılımı">
          {layout.outflowNodes.map((node) => (
            <li key={node.id}>
              <button
                type="button"
                className={clsx('mizan-sankey__pill', activeId === node.id && 'is-active')}
                onClick={() => handleOutflowClick(node)}
              >
                <i style={{ background: node.color }} aria-hidden="true" />
                <span>{node.label}</span>
                <strong className="num mizan-sankey__value">
                  {privateMode ? '••••' : money(node.amount)}
                </strong>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
