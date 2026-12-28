import React from 'react';
import {
  BANKS_10,
  DARK,
  FONT_MONO,
  FONT_SANS,
  LIGHT,
  SYNTHETIC,
  type ScreenId,
} from '../tokens';

/** Official Neta Folded-Ribbon N mark (verbatim geometry from frontend/public/favicon.svg). */
export const NetaMark: React.FC<{ size?: number; uid?: string }> = ({
  size = 40,
  uid = 'nm',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    style={{ display: 'block', flexShrink: 0 }}
  >
    <defs>
      <linearGradient id={`${uid}-bg`} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#151921" />
        <stop offset="52%" stopColor="#090B0F" />
        <stop offset="100%" stopColor="#050608" />
      </linearGradient>
      <linearGradient id={`${uid}-rim`} x1="6" y1="2" x2="58" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
        <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#34D399" stopOpacity="0.32" />
      </linearGradient>
      <radialGradient id={`${uid}-aura`} cx="32" cy="34" r="28" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${uid}-left`} x1="20" y1="16" x2="20" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#B8C4D4" />
        <stop offset="32%" stopColor="#F5F7FA" />
        <stop offset="100%" stopColor="#FFFFFF" />
      </linearGradient>
      <linearGradient id={`${uid}-right`} x1="44" y1="16" x2="44" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="68%" stopColor="#F5F7FA" />
        <stop offset="100%" stopColor="#B8C4D4" />
      </linearGradient>
      <linearGradient id={`${uid}-ribbon`} x1="17" y1="16" x2="47" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#6EE7B7" />
        <stop offset="48%" stopColor="#34D399" />
        <stop offset="100%" stopColor="#059669" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="62" height="62" rx="16.5" fill={`url(#${uid}-bg)`} />
    <rect x="1" y="1" width="62" height="62" rx="16.5" fill={`url(#${uid}-aura)`} />
    <rect x="1.5" y="1.5" width="61" height="61" rx="16" stroke={`url(#${uid}-rim)`} strokeWidth="1.2" />
    <rect x="16" y="16" width="8.5" height="32" rx="2.4" fill={`url(#${uid}-left)`} />
    <rect x="39.5" y="16" width="8.5" height="32" rx="2.4" fill={`url(#${uid}-right)`} />
    <path d="M16 19.5L24.5 31.8V16H18.4C17.07 16 16 17.07 16 18.4V19.5Z" fill="#060709" fillOpacity="0.32" />
    <path d="M48 44.5L39.5 32.2V48H45.6C46.93 48 48 46.93 48 45.6V44.5Z" fill="#060709" fillOpacity="0.32" />
    <path
      d="M18.4 16H24.6C25.45 16 26.24 16.43 26.71 17.13L47.55 44.32C48.36 45.38 47.6 48 45.6 48H39.4C38.55 48 37.76 47.57 37.29 46.87L16.45 19.68C15.64 18.62 16.4 16 18.4 16Z"
      fill={`url(#${uid}-ribbon)`}
    />
  </svg>
);

const IconHome = ({ color }: { color: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
  </svg>
);
const IconList = ({ color }: { color: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round">
    <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
  </svg>
);
const IconCard = ({ color }: { color: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5" width="20" height="14" rx="2.5" />
    <path d="M2 10h20" />
  </svg>
);
const IconChart = ({ color }: { color: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </svg>
);
const IconSliders = ({ color }: { color: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round">
    <path d="M4 6h16M4 12h16M4 18h16" />
    <circle cx="9" cy="6" r="2" fill={color} />
    <circle cx="15" cy="12" r="2" fill={color} />
    <circle cx="11" cy="18" r="2" fill={color} />
  </svg>
);

const IconShield = ({ color, size = 18 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

const IconEyeOff = ({ color, size = 18 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

const IconLock = ({ color, size = 18 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="11" width="16" height="10" rx="2.5" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const IconCheck = ({ color, size = 15 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const IconFile = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="13" y2="17" />
  </svg>
);

/** Clean 9:41 status bar (0 carrier names, 0 notification clutter). */
export const StatusBar: React.FC<{
  dark: boolean;
  styleVariant?: 'ios' | 'android' | 'ipad';
}> = ({ dark, styleVariant = 'ios' }) => {
  const fg = dark ? '#F5F7FA' : '#0B0D11';
  const showIsland = styleVariant === 'ios';
  return (
    <div
      style={{
        height: styleVariant === 'ipad' ? 38 : 48,
        padding: styleVariant === 'ipad' ? '0 26px' : '0 28px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontFamily: FONT_SANS,
        fontSize: styleVariant === 'ipad' ? 14 : 15,
        fontWeight: 600,
        color: fg,
        letterSpacing: '-0.01em',
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>9:41</span>
      {showIsland && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 112,
            height: 28,
            borderRadius: 999,
            background: '#000000',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        />
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <svg width="17" height="12" viewBox="0 0 18 12" fill={fg}>
          <rect x="0" y="7" width="3" height="5" rx="1" />
          <rect x="4.5" y="5" width="3" height="7" rx="1" />
          <rect x="9" y="2.5" width="3" height="9.5" rx="1" />
          <rect x="13.5" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="16" height="12" viewBox="0 0 24 18" fill="none" stroke={fg} strokeWidth="2.4" strokeLinecap="round">
          <path d="M2 6a16 16 0 0 1 20 0" />
          <path d="M6 10a10 10 0 0 1 12 0" />
          <circle cx="12" cy="14.5" r="1.8" fill={fg} stroke="none" />
        </svg>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <div
            style={{
              width: 24,
              height: 12,
              borderRadius: 3.5,
              border: `1.5px solid ${fg}`,
              padding: 1.5,
              display: 'flex',
              opacity: 0.92,
            }}
          >
            <div style={{ flex: 1, background: fg, borderRadius: 1.5 }} />
          </div>
          <div style={{ width: 2, height: 5, borderRadius: 1, background: fg, opacity: 0.7 }} />
        </div>
      </div>
    </div>
  );
};

const MobileDock: React.FC<{ active: number; dark: boolean }> = ({ active, dark }) => {
  const c = dark ? DARK : LIGHT;
  const items = [
    { label: 'Kokpit', Icon: IconHome },
    { label: 'İşlemler', Icon: IconList },
    { label: 'Kartlar', Icon: IconCard },
    { label: 'Analiz', Icon: IconChart },
    { label: 'Plan', Icon: IconSliders },
  ];
  return (
    <div
      style={{
        height: 76,
        borderTop: `1px solid ${c.line}`,
        background: dark ? 'rgba(5,6,8,0.92)' : 'rgba(245,244,239,0.94)',
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        padding: '8px 8px 16px',
        flexShrink: 0,
      }}
    >
      {items.map(({ label, Icon }, i) => {
        const isActive = i === active;
        const color = isActive ? c.text : c.textFaint;
        return (
          <div
            key={label}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
            }}
          >
            <Icon color={color} />
            <span
              style={{
                fontSize: 11,
                fontWeight: isActive ? 650 : 500,
                color,
                letterSpacing: '-0.01em',
              }}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const TabletNav: React.FC<{ active: number; dark: boolean }> = ({ active, dark }) => {
  const c = dark ? DARK : LIGHT;
  const items = ['Kokpit', 'İşlemler', 'Kartlar', 'Analiz', 'Plan', 'Varlıklar'];
  return (
    <div
      style={{
        height: 58,
        borderBottom: `1px solid ${c.line}`,
        padding: '0 26px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <NetaMark size={28} uid={`tn-${dark ? 'd' : 'l'}-${active}`} />
        <span style={{ fontSize: 18, fontWeight: 700, color: c.text, letterSpacing: '-0.03em' }}>
          Neta
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {items.map((label, i) => {
          const on = i === active;
          return (
            <div
              key={label}
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                fontSize: 13.5,
                fontWeight: on ? 650 : 500,
                color: on ? c.text : c.textMuted,
                background: on ? c.bgSunken : 'transparent',
                border: on ? `1px solid ${c.lineStrong}` : '1px solid transparent',
              }}
            >
              {label}
            </div>
          );
        })}
      </div>
      <div
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: c.textMuted,
          padding: '6px 12px',
          borderRadius: 999,
          border: `1px solid ${c.line}`,
          background: c.bgRaised,
        }}
      >
        {SYNTHETIC.periodLabel}
      </div>
    </div>
  );
};

/** Small reusable horizontal sparkline SVG. */
const Sparkline: React.FC<{ values: readonly number[]; color: string; w?: number; h?: number }> = ({
  values,
  color,
  w = 78,
  h = 26,
}) => {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (w - 4) + 2;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none">
      <polyline points={pts} stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const SankeySvg: React.FC<{ w: number; h: number }> = ({ w, h }) => (
  <svg viewBox="0 0 430 246" width={w} height={h} fill="none" style={{ display: 'block', width: '100%', height: 'auto' }}>
    <defs>
      <linearGradient id="sk-rent" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#34D399" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#F4728A" stopOpacity="0.58" />
      </linearGradient>
      <linearGradient id="sk-market" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#34D399" stopOpacity="0.40" />
        <stop offset="100%" stopColor="#D4AF6A" stopOpacity="0.58" />
      </linearGradient>
      <linearGradient id="sk-dining" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#34D399" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.54" />
      </linearGradient>
      <linearGradient id="sk-sub" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#34D399" stopOpacity="0.36" />
        <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.60" />
      </linearGradient>
      <linearGradient id="sk-left" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#34D399" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#34D399" stopOpacity="0.65" />
      </linearGradient>
    </defs>
    {/* Source nodes */}
    <rect x="6" y="10" width="10" height="164" rx="4" fill="#34D399" />
    <rect x="6" y="182" width="10" height="50" rx="4" fill="#10B981" />
    {/* Ribbons */}
    <path d="M16 14 C112 14, 152 8, 250 8 L250 62 C152 62, 112 68, 16 68 Z" fill="url(#sk-rent)" />
    <path d="M16 70 C112 70, 152 72, 250 72 L250 112 C152 112, 112 110, 16 110 Z" fill="url(#sk-market)" />
    <path d="M16 112 C112 112, 152 124, 250 124 L250 148 C152 148, 112 136, 16 136 Z" fill="url(#sk-dining)" />
    <path d="M16 138 C112 138, 152 162, 250 162 L250 174 C152 174, 112 150, 16 150 Z" fill="url(#sk-sub)" />
    <path d="M16 152 C112 152, 152 186, 250 186 L250 232 C152 232, 112 226, 16 226 Z" fill="url(#sk-left)" />
    {/* Target nodes */}
    <rect x="250" y="8" width="9" height="54" rx="3" fill="#F4728A" />
    <rect x="250" y="72" width="9" height="40" rx="3" fill="#D4AF6A" />
    <rect x="250" y="124" width="9" height="24" rx="3" fill="#FBBF24" />
    <rect x="250" y="162" width="9" height="12" rx="3" fill="#38BDF8" />
    <rect x="250" y="186" width="9" height="46" rx="3" fill="#34D399" />
    {/* Labels */}
    <text x="272" y="31" fill="#F5F7FA" fontSize="13.5" fontWeight="650">Kira &amp; Aidat</text>
    <text x="272" y="49" fill="#98A1AE" fontSize="12">₺21.400 · %31,3</text>
    <text x="272" y="89" fill="#F5F7FA" fontSize="13.5" fontWeight="650">Market</text>
    <text x="272" y="106" fill="#98A1AE" fontSize="12">₺14.250 · %20,8</text>
    <text x="272" y="135" fill="#F5F7FA" fontSize="13" fontWeight="650">Yeme &amp; İçme</text>
    <text x="272" y="150" fill="#98A1AE" fontSize="11.5">₺6.890 · %10,1</text>
    <text x="272" y="172" fill="#38BDF8" fontSize="12" fontWeight="650">Abonelik · ₺1.840</text>
    <text x="272" y="206" fill="#34D399" fontSize="13.5" fontWeight="650">Gelirden kalan</text>
    <text x="272" y="224" fill="#98A1AE" fontSize="12">₺21.715,40 · %31,7</text>
  </svg>
);

export const MockAppScreen: React.FC<{
  screenId: ScreenId;
  tablet?: boolean;
  styleVariant?: 'ios' | 'android' | 'ipad';
}> = ({ screenId, tablet = false, styleVariant = 'ios' }) => {
  const isLight = screenId === 'takvim';
  const c = isLight ? LIGHT : DARK;
  const navActive =
    screenId === 'kokpit'
      ? 0
      : screenId === 'takvim'
        ? 1
        : screenId === 'pdf'
          ? 2
          : screenId === 'sankey'
            ? 3
            : screenId === 'whatif'
              ? 4
              : 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: c.bg,
        color: c.text,
        fontFamily: FONT_SANS,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        fontVariantNumeric: 'tabular-nums lining-nums',
      }}
    >
      <StatusBar dark={!isLight} styleVariant={styleVariant} />
      {tablet ? (
        <TabletNav active={navActive} dark={!isLight} />
      ) : (
        <div
          style={{
            height: 46,
            padding: '0 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${c.line}`,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <NetaMark size={26} uid={`mh-${screenId}-${styleVariant}`} />
            <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.03em' }}>Neta</span>
          </div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: c.textMuted,
              padding: '5px 11px',
              borderRadius: 999,
              background: c.bgSunken,
              border: `1px solid ${c.line}`,
            }}
          >
            {SYNTHETIC.periodLabel}
          </div>
        </div>
      )}

      {/* Body */}
      <div
        style={{
          flex: 1,
          padding: tablet ? '22px 26px' : '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: tablet ? 16 : 12,
          overflow: 'hidden',
        }}
      >
        {screenId === 'kokpit' && <ScreenKokpit tablet={tablet} />}
        {screenId === 'pdf' && <ScreenPdf tablet={tablet} />}
        {screenId === 'sankey' && <ScreenSankey tablet={tablet} />}
        {screenId === 'takvim' && <ScreenTakvim tablet={tablet} />}
        {screenId === 'whatif' && <ScreenWhatIf tablet={tablet} />}
        {screenId === 'gizlilik' && <ScreenGizlilik tablet={tablet} />}
      </div>

      {!tablet && <MobileDock active={navActive} dark={!isLight} />}
    </div>
  );
};

const Card: React.FC<{
  bg?: string;
  border?: string;
  pad?: string;
  radius?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ bg = DARK.bgRaised, border = DARK.line, pad = '16px', radius = 14, style, children }) => (
  <div
    style={{
      background: bg,
      border: `1px solid ${border}`,
      borderRadius: radius,
      padding: pad,
      ...style,
    }}
  >
    {children}
  </div>
);

const ScreenKokpit: React.FC<{ tablet: boolean }> = ({ tablet }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: tablet ? '1.1fr 0.9fr' : '1fr',
      gap: tablet ? 16 : 12,
      flex: 1,
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card pad={tablet ? '22px' : '18px'}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13.5, color: DARK.textMuted, fontWeight: 500 }}>
            Gelirden kalan
          </span>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: DARK.positive,
              padding: '3px 9px',
              borderRadius: 999,
              background: 'rgba(52,211,153,0.12)',
              border: '1px solid rgba(52,211,153,0.28)',
            }}
          >
            Tasarruf {SYNTHETIC.savingsRate}
          </span>
        </div>
        <div
          style={{
            marginTop: 8,
            fontSize: tablet ? 52 : 44,
            fontWeight: 700,
            letterSpacing: '-0.036em',
            color: DARK.positive,
            lineHeight: 1.05,
          }}
        >
          {SYNTHETIC.residualInt}
          <span style={{ fontSize: tablet ? 30 : 25, opacity: 0.72, fontWeight: 600 }}>
            {SYNTHETIC.residualCents}
          </span>
        </div>
        <div style={{ marginTop: 6, fontSize: 12, color: DARK.textFaint }}>
          Kaydedilen gelir eksi net harcama · banka bakiyesi değil
        </div>

        <div
          style={{
            marginTop: 16,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            borderRadius: 10,
            background: DARK.bgSunken,
            border: `1px solid ${DARK.line}`,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: 12, color: DARK.textMuted }}>Gelir</div>
            <div style={{ marginTop: 3, fontSize: 19, fontWeight: 650, color: DARK.positive }}>
              {SYNTHETIC.incomeTotal}
            </div>
          </div>
          <div style={{ padding: '12px 14px', borderLeft: `1px solid ${DARK.line}` }}>
            <div style={{ fontSize: 12, color: DARK.textMuted }}>Net harcama</div>
            <div style={{ marginTop: 3, fontSize: 19, fontWeight: 650, color: DARK.negative }}>
              {SYNTHETIC.spendTotal}
            </div>
          </div>
        </div>
      </Card>

      {/* Budget Pace Burn-Down */}
      <Card pad={tablet ? '20px' : '16px'}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 650 }}>Bütçe temposu</div>
            <div style={{ fontSize: 12, color: DARK.textMuted, marginTop: 2 }}>
              Hedef {SYNTHETIC.budgetTarget} · Kalan 2 gün
            </div>
          </div>
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 650,
              color: DARK.warning,
              background: 'rgba(251,191,36,0.12)',
              border: '1px solid rgba(251,191,36,0.28)',
              padding: '3px 9px',
              borderRadius: 999,
            }}
          >
            {SYNTHETIC.budgetUsedPct}
          </span>
        </div>
        <svg viewBox="0 0 320 96" width="100%" height={tablet ? 116 : 94} fill="none" style={{ marginTop: 12, display: 'block' }}>
          <line x1="8" y1="84" x2="312" y2="84" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <line x1="8" y1="16" x2="312" y2="16" stroke="rgba(255,255,255,0.08)" strokeWidth="1" strokeDasharray="4 4" />
          {/* Ideal pace */}
          <line x1="8" y1="84" x2="312" y2="16" stroke="#768090" strokeWidth="1.5" strokeDasharray="5 5" />
          {/* Actual cumulative spend */}
          <path
            d="M8 84 L48 64 L88 58 L128 48 L168 42 L208 32 L248 25 L284 22"
            stroke="#F4728A"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="284" cy="22" r="4.5" fill="#F4728A" stroke="#0C0E12" strokeWidth="2" />
          {/* Projection */}
          <line x1="284" y1="22" x2="312" y2="18" stroke="#FBBF24" strokeWidth="2" strokeDasharray="3 3" />
          <text x="10" y="12" fill="#768090" fontSize="10.5">Hedef ₺52K</text>
          <text x="242" y="12" fill="#FBBF24" fontSize="10.5">Tahmin ₺50,2K</text>
        </svg>
      </Card>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card pad="14px 16px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: 13.5, fontWeight: 650 }}>Yaklaşan &amp; son hareketler</span>
          <span style={{ fontSize: 12, color: DARK.positive, fontWeight: 600 }}>Kuruş mutabık</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {SYNTHETIC.pdfRows.slice(0, tablet ? 4 : 3).map((r) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: r.badgeBg,
                  color: r.badgeColor,
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {r.badge}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>{r.merchant}</div>
                <div style={{ fontSize: 11.5, color: DARK.textFaint }}>{r.meta}</div>
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 650, color: DARK.text }}>{r.amount}</div>
            </div>
          ))}
        </div>
      </Card>

      {tablet && (
        <Card pad="16px">
          <div style={{ fontSize: 13.5, fontWeight: 650, marginBottom: 10 }}>Aktif kartlar</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { name: 'Akbank Axess', debt: '₺18.420,10', cut: 'Kesim 25 Kas' },
              { name: 'Garanti Bonus', debt: '₺11.884,50', cut: 'Kesim 28 Kas' },
            ].map((k) => (
              <div
                key={k.name}
                style={{
                  padding: '12px',
                  borderRadius: 10,
                  background: DARK.bgSunken,
                  border: `1px solid ${DARK.line}`,
                }}
              >
                <div style={{ fontSize: 12, color: DARK.textMuted }}>{k.name}</div>
                <div style={{ fontSize: 18, fontWeight: 650, marginTop: 4 }}>{k.debt}</div>
                <div style={{ fontSize: 11.5, color: DARK.info, marginTop: 4 }}>{k.cut}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  </div>
);

const ScreenPdf: React.FC<{ tablet: boolean }> = ({ tablet }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: tablet ? '1fr 1fr' : '1fr',
      gap: tablet ? 16 : 11,
      flex: 1,
    }}
  >
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* File card */}
      <Card pad="16px">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 11,
              background: 'rgba(52,211,153,0.12)',
              border: '1px solid rgba(52,211,153,0.28)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <IconFile color={DARK.positive} size={20} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 15, fontWeight: 650 }}>Ekstre_Kasim.pdf</span>
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 650,
                  color: DARK.positive,
                  background: 'rgba(52,211,153,0.12)',
                  border: '1px solid rgba(52,211,153,0.30)',
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontFamily: FONT_MONO,
                }}
              >
                0 B sunucuya
              </span>
            </div>
            <div
              style={{
                marginTop: 8,
                height: 6,
                borderRadius: 999,
                background: DARK.bgSunken,
                overflow: 'hidden',
              }}
            >
              <div style={{ width: '100%', height: '100%', background: DARK.positive, borderRadius: 999 }} />
            </div>
          </div>
        </div>
        <div
          style={{
            marginTop: 14,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(52,211,153,0.08)',
            border: '1px solid rgba(52,211,153,0.24)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            fontWeight: 600,
            color: DARK.positive,
          }}
        >
          <IconCheck color={DARK.positive} size={15} />
          <span>0,00 ₺ fark · Kuruş mutabakatı doğrulandı</span>
        </div>
      </Card>

      {/* Extracted rows */}
      <Card pad="14px 16px">
        <div style={{ fontSize: 12.5, color: DARK.textMuted, fontWeight: 600, marginBottom: 10 }}>
          Ayrıştırılan satırlar (4 / 38 örnek)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {SYNTHETIC.pdfRows.map((r) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: r.badgeBg,
                  color: r.badgeColor,
                  fontSize: 11.5,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {r.badge}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{r.merchant}</span>
                  {r.tag && (
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 600,
                        color: DARK.info,
                        background: 'rgba(56,189,248,0.14)',
                        padding: '1px 7px',
                        borderRadius: 999,
                      }}
                    >
                      {r.tag}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: DARK.textFaint }}>{r.meta}</div>
              </div>
              <span style={{ fontSize: 13.5, fontWeight: 650 }}>{r.amount}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>

    {/* 10 Turkish banks grid */}
    <Card pad="16px" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 14, fontWeight: 650 }}>10 Türk bankası · PDF &amp; CSV</span>
        <span style={{ fontSize: 11.5, color: DARK.textMuted }}>Sıfır şifre</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {BANKS_10.map((b) => (
          <div
            key={b}
            style={{
              padding: '9px 11px',
              borderRadius: 9,
              background: DARK.bgSunken,
              border: `1px solid ${DARK.line}`,
              fontSize: 12.5,
              fontWeight: 550,
              color: DARK.text,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>{b}</span>
            <span style={{ width: 6, height: 6, borderRadius: 999, background: DARK.positive }} />
          </div>
        ))}
      </div>
      {tablet && (
        <div
          style={{
            marginTop: 'auto',
            padding: '12px 14px',
            borderRadius: 10,
            background: DARK.bgSunken,
            border: `1px solid ${DARK.line}`,
            fontSize: 12.5,
            color: DARK.textMuted,
            lineHeight: 1.5,
          }}
        >
          Kart borcu ödemeleri, iadeler ve puan/bonus hareketleri gerçek harcama toplamından
          otomatik ayrılır. Ham PDF cihazından dışarı çıkmaz.
        </div>
      )}
    </Card>
  </div>
);

const ScreenSankey: React.FC<{ tablet: boolean }> = ({ tablet }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: tablet ? '1.15fr 0.85fr' : '1fr',
      gap: tablet ? 16 : 12,
      flex: 1,
    }}
  >
    <Card pad="18px" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 650 }}>Nakit Akışı (Sankey)</div>
          <div style={{ fontSize: 12, color: DARK.textMuted, marginTop: 2 }}>
            Gelir {SYNTHETIC.incomeTotal} → Harcama &amp; Kalan
          </div>
        </div>
        <span
          style={{
            fontSize: 11.5,
            color: DARK.positive,
            background: 'rgba(52,211,153,0.12)',
            border: '1px solid rgba(52,211,153,0.28)',
            padding: '3px 9px',
            borderRadius: 999,
            fontWeight: 600,
          }}
        >
          {SYNTHETIC.periodLabel}
        </span>
      </div>
      <div style={{ marginTop: 4 }}>
        <SankeySvg w={tablet ? 520 : 380} h={tablet ? 280 : 210} />
      </div>
      <div
        style={{
          marginTop: 'auto',
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 8,
        }}
      >
        {[
          { k: 'Maaş', v: SYNTHETIC.incomeSalary, c: DARK.positive },
          { k: 'Ek gelir', v: SYNTHETIC.incomeExtra, c: DARK.positive },
          { k: 'Net gider', v: SYNTHETIC.spendTotal, c: DARK.negative },
        ].map((x) => (
          <div
            key={x.k}
            style={{
              padding: '9px 10px',
              borderRadius: 9,
              background: DARK.bgSunken,
              border: `1px solid ${DARK.line}`,
            }}
          >
            <div style={{ fontSize: 11, color: DARK.textFaint }}>{x.k}</div>
            <div style={{ fontSize: 14, fontWeight: 650, color: x.c, marginTop: 2 }}>{x.v}</div>
          </div>
        ))}
      </div>
    </Card>

    <Card pad="16px" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 14, fontWeight: 650 }}>Kategori payı &amp; 6 ay trendi</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {SYNTHETIC.categories.map((cat) => (
          <div key={cat.label} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{cat.label}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11.5, color: cat.delta.startsWith('−') ? DARK.positive : DARK.negative }}>
                  {cat.delta}
                </span>
                <span style={{ fontSize: 13, fontWeight: 650 }}>{cat.amount}</span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  flex: 1,
                  height: 7,
                  borderRadius: 999,
                  background: DARK.bgSunken,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${cat.pct * 1.9}%`,
                    maxWidth: '100%',
                    height: '100%',
                    borderRadius: 999,
                    background: cat.color,
                  }}
                />
              </div>
              <Sparkline values={cat.spark} color={cat.color} w={tablet ? 72 : 58} h={20} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  </div>
);

/** Frame 04: Warm Stone Porcelain LIGHT theme! */
const ScreenTakvim: React.FC<{ tablet: boolean }> = ({ tablet }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: tablet ? '1.1fr 0.9fr' : '1fr',
      gap: tablet ? 16 : 12,
      flex: 1,
    }}
  >
    <Card bg={LIGHT.bgRaised} border={LIGHT.line} pad="16px">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 650, color: LIGHT.text }}>Harcama ısı haritası</div>
          <div style={{ fontSize: 12, color: LIGHT.textMuted }}>{SYNTHETIC.periodLabel} · Günlük yoğunluk</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 10.5, color: LIGHT.textFaint, marginRight: 2 }}>Az</span>
          {LIGHT.heat.slice(1).map((col, idx) => (
            <span key={idx} style={{ width: 10, height: 10, borderRadius: 3, background: col }} />
          ))}
          <span style={{ fontSize: 10.5, color: LIGHT.textFaint, marginLeft: 2 }}>Yoğun</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5, marginBottom: 6 }}>
        {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'].map((d) => (
          <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: LIGHT.textFaint }}>
            {d}
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 5 }}>
        {SYNTHETIC.calendarLevels.map((lvl, idx) => {
          const day = idx - 2;
          const valid = day >= 1 && day <= 30;
          const ev = valid ? SYNTHETIC.calendarEvents[day] : undefined;
          const dotColor =
            ev === 'income'
              ? LIGHT.positive
              : ev === 'sub'
                ? LIGHT.info
                : ev === 'cutoff'
                  ? LIGHT.warning
                  : ev === 'payment'
                    ? LIGHT.negative
                    : 'transparent';
          return (
            <div
              key={idx}
              style={{
                height: tablet ? 46 : 36,
                borderRadius: 8,
                background: valid ? LIGHT.heat[lvl] : 'transparent',
                border: valid && day === 18 ? `1.5px solid ${LIGHT.text}` : valid ? `1px solid ${LIGHT.line}` : 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
              }}
            >
              {valid && (
                <>
                  <span style={{ fontSize: 12, fontWeight: 600, color: lvl >= 4 ? '#FFFFFF' : LIGHT.text }}>
                    {day}
                  </span>
                  <span style={{ width: 4.5, height: 4.5, borderRadius: 999, background: dotColor }} />
                </>
              )}
            </div>
          );
        })}
      </div>

      <div
        style={{
          marginTop: 12,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 11,
          color: LIGHT.textMuted,
        }}
      >
        {[
          { l: 'Gelir', c: LIGHT.positive },
          { l: 'Kesim', c: LIGHT.warning },
          { l: 'Ödeme', c: LIGHT.negative },
          { l: 'Abonelik', c: LIGHT.info },
        ].map((leg) => (
          <span key={leg.l} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: 999, background: leg.c }} />
            {leg.l}
          </span>
        ))}
      </div>
    </Card>

    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Card bg={LIGHT.bgRaised} border={LIGHT.line} pad="16px">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 650, color: LIGHT.text }}>Gizli faiz &amp; aidat radarı</span>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 650,
              color: LIGHT.warning,
              background: 'rgba(180,83,9,0.10)',
              border: '1px solid rgba(180,83,9,0.24)',
              padding: '3px 9px',
              borderRadius: 999,
            }}
          >
            2 bulgu
          </span>
        </div>
        <div style={{ marginTop: 10, fontSize: 34, fontWeight: 700, color: LIGHT.negative, letterSpacing: '-0.03em' }}>
          {SYNTHETIC.feeLeakageTotal}
        </div>
        <div style={{ fontSize: 12, color: LIGHT.textMuted, marginTop: 2 }}>
          Son ekstrede tespit edilen gereksiz finansman yükü
        </div>

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[
            { label: 'Yıllık kart üyelik aidatı', val: SYNTHETIC.cardAnnualFee, tag: 'İade talep edilebilir' },
            { label: 'Dönem faizi + KKDF / BSMV', val: SYNTHETIC.kkdfBsmvInterest, tag: '%30 yasal vergi dahil' },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: LIGHT.bgSunken,
                border: `1px solid ${LIGHT.line}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: LIGHT.text }}>{item.label}</div>
                <div style={{ fontSize: 11, color: LIGHT.textFaint }}>{item.tag}</div>
              </div>
              <span style={{ fontSize: 14, fontWeight: 700, color: LIGHT.negative }}>{item.val}</span>
            </div>
          ))}
        </div>
      </Card>

      {tablet && (
        <Card bg={LIGHT.bgRaised} border={LIGHT.line} pad="16px">
          <div style={{ fontSize: 13.5, fontWeight: 650, color: LIGHT.text }}>Taksit takvimi</div>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { name: 'Elektronik · 3/6 taksit', amount: '₺2.450,00' },
              { name: 'Sigorta · 5/9 taksit', amount: '₺1.180,00' },
            ].map((t) => (
              <div key={t.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: LIGHT.textMuted }}>
                <span>{t.name}</span>
                <strong style={{ color: LIGHT.text }}>{t.amount}</strong>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  </div>
);

const ScreenWhatIf: React.FC<{ tablet: boolean }> = ({ tablet }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: tablet ? '1.1fr 0.9fr' : '1fr',
      gap: tablet ? 16 : 12,
      flex: 1,
    }}
  >
    <Card pad="18px">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 650 }}>What-If 12 ay şelalesi</div>
          <div style={{ fontSize: 12, color: DARK.textMuted, marginTop: 2 }}>
            Ek aylık tasarruf: +₺6.000 varsayımı
          </div>
        </div>
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 650,
            color: DARK.positive,
            background: 'rgba(52,211,153,0.12)',
            border: '1px solid rgba(52,211,153,0.28)',
            padding: '3px 9px',
            borderRadius: 999,
          }}
        >
          12 ay: ₺690K
        </span>
      </div>

      {/* Waterfall bars */}
      <div
        style={{
          marginTop: 18,
          height: tablet ? 230 : 185,
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: 10,
          alignItems: 'end',
          paddingBottom: 24,
          position: 'relative',
        }}
      >
        {SYNTHETIC.waterfall.map((w) => {
          const max = 720;
          const bottomPct = (Math.min(w.start, w.end) / max) * 100;
          const heightPct = (Math.abs(w.end - w.start) / max) * 100;
          return (
            <div key={w.label} style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div
                style={{
                  position: 'absolute',
                  bottom: `${bottomPct}%`,
                  height: `${Math.max(8, heightPct)}%`,
                  width: '72%',
                  borderRadius: 7,
                  background: w.color,
                  display: 'flex',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    top: -20,
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: DARK.text,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {w.display}
                </span>
              </div>
              <span
                style={{
                  position: 'absolute',
                  bottom: -24,
                  fontSize: 10.5,
                  color: DARK.textMuted,
                  whiteSpace: 'nowrap',
                }}
              >
                {w.label}
              </span>
            </div>
          );
        })}
      </div>
    </Card>

    <Card pad="16px" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 14, fontWeight: 650 }}>Altın, gümüş &amp; döviz</span>
        <span style={{ fontSize: 11, color: DARK.gold, fontWeight: 600 }}>Tahmini değer</span>
      </div>
      <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.03em' }}>
        {SYNTHETIC.portfolioTotal}
      </div>

      {/* Allocation bar */}
      <div style={{ height: 10, borderRadius: 999, overflow: 'hidden', display: 'flex', gap: 2 }}>
        <div style={{ width: '53%', background: DARK.gold }} />
        <div style={{ width: '34%', background: DARK.info }} />
        <div style={{ width: '13%', background: DARK.positive }} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {[
          { label: 'Gram Altın', sub: SYNTHETIC.goldGrams, val: SYNTHETIC.goldVal, c: DARK.gold },
          { label: 'ABD Doları (USD)', sub: SYNTHETIC.usdAmount, val: SYNTHETIC.usdVal, c: DARK.info },
          { label: 'Euro (EUR)', sub: SYNTHETIC.eurAmount, val: SYNTHETIC.eurVal, c: DARK.positive },
        ].map((a) => (
          <div
            key={a.label}
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: DARK.bgSunken,
              border: `1px solid ${DARK.line}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span style={{ width: 9, height: 9, borderRadius: 999, background: a.c }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{a.label}</div>
                <div style={{ fontSize: 11.5, color: DARK.textFaint }}>{a.sub}</div>
              </div>
            </div>
            <span style={{ fontSize: 14, fontWeight: 650 }}>{a.val}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: DARK.textFaint, marginTop: 'auto' }}>
        USD/EUR: ECB referans kuru · Altın/gümüş: girdiğin birim fiyat. Bilgilendirme amaçlıdır.
      </div>
    </Card>
  </div>
);

/** Frame 06: Privacy mask active + transparent Free vs Neta Pro summary (ZERO hardcoded ₺ prices!). */
const ScreenGizlilik: React.FC<{ tablet: boolean }> = ({ tablet }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: tablet ? '1fr 1fr' : '1fr',
      gap: tablet ? 16 : 12,
      flex: 1,
    }}
  >
    <Card pad="16px" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconEyeOff color={DARK.positive} size={17} />
          <span style={{ fontSize: 14, fontWeight: 650 }}>Gizlilik maskesi açık</span>
        </div>
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 650,
            color: DARK.positive,
            background: 'rgba(52,211,153,0.12)',
            border: '1px solid rgba(52,211,153,0.28)',
            padding: '3px 9px',
            borderRadius: 999,
          }}
        >
          Aktif
        </span>
      </div>
      <div style={{ fontSize: 38, fontWeight: 700, letterSpacing: '0.08em', color: DARK.text }}>
        ••••••
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {[
          { k: 'Gelir', v: '•••••' },
          { k: 'Net harcama', v: '•••••' },
        ].map((x) => (
          <div
            key={x.k}
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: DARK.bgSunken,
              border: `1px solid ${DARK.line}`,
            }}
          >
            <div style={{ fontSize: 11.5, color: DARK.textFaint }}>{x.k}</div>
            <div style={{ fontSize: 18, fontWeight: 650, letterSpacing: '0.1em', marginTop: 2 }}>
              {x.v}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
        {[
          { Icon: IconLock, label: 'PIN kilidi' },
          { Icon: IconShield, label: 'Yerel yedek' },
        ].map(({ Icon, label }) => (
          <div
            key={label}
            style={{
              flex: 1,
              padding: '9px 10px',
              borderRadius: 9,
              background: DARK.bgSunken,
              border: `1px solid ${DARK.line}`,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 12,
              fontWeight: 600,
              color: DARK.textMuted,
            }}
          >
            <Icon color={DARK.positive} size={14} />
            {label}
          </div>
        ))}
      </div>
    </Card>

    {/* Transparent Free vs Neta Pro feature summary — ZERO hardcoded prices! */}
    <Card pad="16px" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 14, fontWeight: 650 }}>Ücretsiz &amp; Neta Pro</span>
        <span style={{ fontSize: 11.5, color: DARK.textMuted }}>Sıfır reklam</span>
      </div>
      {[
        { label: 'PDF/CSV ekstre (cihaz içi)', free: 'Ayda 2', pro: 'Sınırsız' },
        { label: 'Aktif kredi kartı', free: '1 kart', pro: 'Sınırsız' },
        { label: 'Yerel JSON/CSV yedek', free: 'Açık', pro: 'Açık' },
        { label: 'Sankey & What-If şelalesi', free: 'Örnek', pro: 'Tam erişim' },
        { label: 'Faiz & aidat radarı', free: 'Özet', pro: 'Tam radar' },
        { label: 'Çoklu cihaz bulut eşitleme', free: 'Yerel', pro: 'Bulut' },
      ].map((row) => (
        <div
          key={row.label}
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 64px 78px',
            alignItems: 'center',
            padding: '7px 0',
            borderBottom: `1px solid ${DARK.line}`,
            fontSize: 12,
          }}
        >
          <span style={{ color: DARK.text, fontWeight: 550 }}>{row.label}</span>
          <span style={{ color: DARK.textFaint, textAlign: 'right' }}>{row.free}</span>
          <span style={{ color: DARK.positive, fontWeight: 650, textAlign: 'right' }}>{row.pro}</span>
        </div>
      ))}
      <div style={{ fontSize: 11, color: DARK.textFaint, marginTop: 2 }}>
        Reklam ve veri satışı yok. Güncel plan koşulları uygulama içinde mağaza tarafından gösterilir.
      </div>
    </Card>
  </div>
);
