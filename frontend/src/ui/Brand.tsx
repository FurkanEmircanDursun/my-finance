import { useId } from 'react'

/**
 * Neta Architectural Folded-Ribbon Monogram:
 * Pure obsidian squircle housing twin Swiss vertical pillars united by a
 * razor-sharp folded emerald diagonal ribbon — expressing net balance and
 * clarity from 16px favicon to 1024px App Store icon.
 */
export function BrandMark({
  size = 36,
  className = '',
  animated = false,
}: {
  size?: number
  className?: string
  animated?: boolean
}) {
  const uid = useId().replace(/:/g, '')
  const bgId = `neta-bg-${uid}`
  const rimId = `neta-rim-${uid}`
  const auraId = `neta-aura-${uid}`
  const ribbonId = `neta-ribbon-${uid}`
  const leftId = `neta-left-${uid}`
  const rightId = `neta-right-${uid}`

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`mizan-mark ${animated ? 'mizan-mark--animated' : ''} ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#151921" />
          <stop offset="52%" stopColor="#090B0F" />
          <stop offset="100%" stopColor="#050608" />
        </linearGradient>
        <linearGradient id={rimId} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0.32" />
        </linearGradient>
        <radialGradient id={auraId} cx="32" cy="34" r="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={leftId} x1="20" y1="16" x2="20" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8C4D4" />
          <stop offset="32%" stopColor="#F5F7FA" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={rightId} x1="44" y1="16" x2="44" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#F5F7FA" />
          <stop offset="100%" stopColor="#B8C4D4" />
        </linearGradient>
        <linearGradient id={ribbonId} x1="17" y1="16" x2="47" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EE7B7" />
          <stop offset="48%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>

      {/* Pure obsidian squircle */}
      <rect x="1" y="1" width="62" height="62" rx="16.5" fill={`url(#${bgId})`} />
      <rect x="1" y="1" width="62" height="62" rx="16.5" fill={`url(#${auraId})`} />
      <rect x="1.5" y="1.5" width="61" height="61" rx="16" stroke={`url(#${rimId})`} strokeWidth="1.2" />

      {/* Left architectural pillar */}
      <rect x="16" y="16" width="8.5" height="32" rx="2.4" fill={`url(#${leftId})`} />
      {/* Right architectural pillar */}
      <rect x="39.5" y="16" width="8.5" height="32" rx="2.4" fill={`url(#${rightId})`} />

      {/* Subtle fold cast shadows on both pillars */}
      <path d="M16 19.5L24.5 31.8V16H18.4C17.07 16 16 17.07 16 18.4V19.5Z" fill="#060709" fillOpacity="0.32" />
      <path d="M48 44.5L39.5 32.2V48H45.6C46.93 48 48 46.93 48 45.6V44.5Z" fill="#060709" fillOpacity="0.32" />

      {/* Sculpted diagonal emerald ribbon */}
      <path
        className="mizan-mark__beam"
        d="M18.4 16H24.6C25.45 16 26.24 16.43 26.71 17.13L47.55 44.32C48.36 45.38 47.6 48 45.6 48H39.4C38.55 48 37.76 47.57 37.29 46.87L16.45 19.68C15.64 18.62 16.4 16 18.4 16Z"
        fill={`url(#${ribbonId})`}
      />
    </svg>
  )
}

export function Brand({
  size = 34,
  wordmark = true,
  subtitle,
  animated = false,
  className = '',
}: {
  size?: number
  wordmark?: boolean
  subtitle?: string
  animated?: boolean
  className?: string
}) {
  return (
    <span className={`mizan-brand ${className}`.trim()}>
      <BrandMark size={size} animated={animated} />
      {wordmark && (
        <span className="mizan-brand__text">
          <span className="mizan-wordmark">Neta</span>
          {subtitle && <span className="mizan-brand__subtitle">{subtitle}</span>}
        </span>
      )}
    </span>
  )
}
