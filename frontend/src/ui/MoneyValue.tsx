import NumberFlow, { useCanAnimate } from '@number-flow/react'
import { money, money2 } from '../core/money'

function splitTurkishMoney(formatted: string): [string, string] {
  const comma = formatted.lastIndexOf(',')
  if (comma === -1) return [formatted, '']
  return [formatted.slice(0, comma), formatted.slice(comma)]
}

/**
 * Pure helper computing currency formatting parts for MoneyValue, exported for unit tests.
 */
export function resolveMoneyDisplay(
  value: number,
  {
    decimals = true,
    sign = false,
    privateMode = false,
  }: { decimals?: boolean; sign?: boolean; privateMode?: boolean } = {},
) {
  if (privateMode) {
    return {
      exact: 'Gizli tutar',
      visual: '••••',
      signPrefix: '',
      majorAbs: 0,
      masked: true,
    }
  }
  const exact = decimals ? money2(value, { sign }) : money(value, { sign })
  const neg = value < 0
  const signPrefix = sign && !neg && value !== 0 ? '+' : neg ? '−' : ''
  return {
    exact,
    visual: exact,
    signPrefix,
    majorAbs: Math.abs(value) / 100,
    masked: false,
  }
}

/**
 * Zero-CLS rolling odometer currency display powered by @number-flow/react.
 * Renders the exact value immediately on mount (zero 84%→100% jump and zero 60fps React re-renders),
 * smoothly rolls changed digits on scrubbing / period / scenario updates,
 * respects prefers-reduced-motion, and completely masks amounts under privateMode.
 */
export function MoneyValue({
  value,
  className = '',
  decimals = true,
  sign = false,
  splitFraction = true,
  duration = 420,
  privateMode = false,
}: {
  value: number
  className?: string
  decimals?: boolean
  sign?: boolean
  splitFraction?: boolean
  duration?: number
  privateMode?: boolean
}) {
  const canAnimate = useCanAnimate({ respectMotionPreference: true })
  const display = resolveMoneyDisplay(value, { decimals, sign, privateMode })

  if (display.masked) {
    return (
      <span className={`money-value num ${className}`.trim()} data-masked="true">
        <span className="sr-only money-value__accessible">{display.exact}</span>
        <span aria-hidden="true">{display.visual}</span>
      </span>
    )
  }

  const useFlow = canAnimate && duration > 0
  const timingMs = Math.min(460, Math.max(200, duration))

  if (!useFlow) {
    const [whole, fraction] =
      splitFraction && decimals ? splitTurkishMoney(display.visual) : [display.visual, '']
    return (
      <span className={`money-value num ${className}`.trim()}>
        <span className="sr-only money-value__accessible">{display.exact}</span>
        <span aria-hidden="true">
          {whole}
          {fraction && <span className="money-value__fraction">{fraction}</span>}
        </span>
      </span>
    )
  }

  return (
    <span
      className={`money-value num ${className}`.trim()}
      data-split={splitFraction && decimals ? 'true' : undefined}
    >
      <span className="sr-only money-value__accessible">{display.exact}</span>
      <span aria-hidden="true" className="money-value__flow">
        <NumberFlow
          value={display.majorAbs}
          prefix={`${display.signPrefix}₺`}
          locales="tr-TR"
          format={{
            minimumFractionDigits: decimals ? 2 : 0,
            maximumFractionDigits: decimals ? 2 : 0,
          }}
          transformTiming={{ duration: timingMs, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
          spinTiming={{ duration: timingMs, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
          opacityTiming={{ duration: 160, easing: 'ease-out' }}
          respectMotionPreference
        />
      </span>
    </span>
  )
}

/** Zero-CLS rolling integer for habit scores, percentages, and KPI counters. */
export function RollingNumber({
  value,
  suffix = '',
  prefix = '',
  className = '',
  duration = 380,
  privateMode = false,
}: {
  value: number
  suffix?: string
  prefix?: string
  className?: string
  duration?: number
  privateMode?: boolean
}) {
  const canAnimate = useCanAnimate({ respectMotionPreference: true })

  if (privateMode) {
    return (
      <span className={`num ${className}`.trim()} data-masked="true">
        <span className="sr-only money-value__accessible">Gizli değer</span>
        <span aria-hidden="true">••{suffix}</span>
      </span>
    )
  }

  const useFlow = canAnimate && duration > 0
  const timingMs = Math.min(440, Math.max(180, duration))

  return (
    <span className={`num ${className}`.trim()}>
      <span className="sr-only money-value__accessible">
        {prefix}
        {value}
        {suffix}
      </span>
      <span aria-hidden="true">
        {useFlow ? (
          <NumberFlow
            value={value}
            prefix={prefix}
            suffix={suffix}
            locales="tr-TR"
            format={{ maximumFractionDigits: 0 }}
            transformTiming={{ duration: timingMs, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
            spinTiming={{ duration: timingMs, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }}
            opacityTiming={{ duration: 160, easing: 'ease-out' }}
            respectMotionPreference
          />
        ) : (
          <>
            {prefix}
            {value}
            {suffix}
          </>
        )}
      </span>
    </span>
  )
}
