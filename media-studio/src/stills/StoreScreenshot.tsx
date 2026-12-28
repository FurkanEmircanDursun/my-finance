import React from 'react';
import '@fontsource-variable/geist';
import { MockAppScreen, NetaMark } from '../components/MockScreens';
import { BANKS_10, DARK, FONT_SANS, FRAMES, LIGHT, SYNTHETIC, type ScreenId } from '../tokens';

export type DeviceFormat = 'iphone69' | 'ipad13' | 'playPhone';

const FORMAT_SPEC: Record<
  DeviceFormat,
  {
    width: number;
    height: number;
    padX: number;
    topPad: number;
    headlineSize: number;
    subSize: number;
    eyebrowSize: number;
    deviceW: number;
    deviceH: number;
    deviceRadius: number;
    bezel: number;
    scale: number;
    tablet: boolean;
    statusVariant: 'ios' | 'android' | 'ipad';
  }
> = {
  iphone69: {
    width: 1320,
    height: 2868,
    padX: 92,
    topPad: 116,
    headlineSize: 96,
    subSize: 40,
    eyebrowSize: 28,
    deviceW: 1080,
    deviceH: 2140,
    deviceRadius: 96,
    bezel: 18,
    scale: 2.38,
    tablet: false,
    statusVariant: 'ios',
  },
  playPhone: {
    width: 1080,
    height: 1920,
    padX: 56,
    topPad: 76,
    headlineSize: 64,
    subSize: 28,
    eyebrowSize: 21,
    deviceW: 830,
    deviceH: 1560,
    deviceRadius: 58,
    bezel: 14,
    scale: 1.66,
    tablet: false,
    statusVariant: 'android',
  },
  ipad13: {
    width: 2064,
    height: 2752,
    padX: 116,
    topPad: 112,
    headlineSize: 108,
    subSize: 44,
    eyebrowSize: 30,
    deviceW: 1820,
    deviceH: 2080,
    deviceRadius: 64,
    bezel: 20,
    scale: 1.88,
    tablet: true,
    statusVariant: 'ipad',
  },
};

export const StoreScreenshot: React.FC<{
  screenId: ScreenId;
  format: DeviceFormat;
}> = ({ screenId, format }) => {
  const frame = FRAMES.find((f) => f.id === screenId)!;
  const spec = FORMAT_SPEC[format];
  const isLight = frame.theme === 'light';
  const c = isLight ? LIGHT : DARK;

  // Inner logical resolution scaled cleanly to fill the device frame
  const innerW = (spec.deviceW - spec.bezel * 2) / spec.scale;
  const innerH = (spec.deviceH - spec.bezel * 2) / spec.scale;

  return (
    <div
      style={{
        width: spec.width,
        height: spec.height,
        background: c.bg,
        color: c.text,
        fontFamily: FONT_SANS,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Subtle architectural hairline grid (flat, zero neon/radial slop) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(${isLight ? 'rgba(11,13,17,0.025)' : 'rgba(255,255,255,0.022)'} 1px, transparent 1px), linear-gradient(90deg, ${isLight ? 'rgba(11,13,17,0.025)' : 'rgba(255,255,255,0.022)'} 1px, transparent 1px)`,
          backgroundSize: format === 'ipad13' ? '120px 120px' : '96px 96px',
          pointerEvents: 'none',
        }}
      />

      {/* Editorial headline block */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          padding: `${spec.topPad}px ${spec.padX}px 0`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: format === 'playPhone' ? 14 : 20,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: format === 'playPhone' ? '9px 20px' : '11px 24px',
            borderRadius: 999,
            border: `1px solid ${isLight ? 'rgba(4,120,87,0.28)' : 'rgba(52,211,153,0.30)'}`,
            background: isLight ? 'rgba(4,120,87,0.07)' : 'rgba(52,211,153,0.09)',
            color: c.positive,
            fontSize: spec.eyebrowSize,
            fontWeight: 600,
            letterSpacing: '-0.01em',
          }}
        >
          <span
            style={{
              width: format === 'playPhone' ? 9 : 11,
              height: format === 'playPhone' ? 9 : 11,
              borderRadius: 999,
              background: c.positive,
            }}
          />
          {frame.eyebrow}
        </div>

        <h1
          style={{
            margin: 0,
            fontSize: spec.headlineSize,
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: '-0.04em',
            color: c.text,
            maxWidth: spec.width - spec.padX * 2,
          }}
        >
          {frame.headline}
        </h1>

        <p
          style={{
            margin: 0,
            fontSize: spec.subSize,
            fontWeight: 450,
            lineHeight: 1.32,
            letterSpacing: '-0.015em',
            color: c.textMuted,
            maxWidth: format === 'ipad13' ? 1420 : spec.width - spec.padX * 2,
          }}
        >
          {frame.subheadline}
        </p>
      </div>

      {/* Architectural device frame */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          marginTop: format === 'playPhone' ? 52 : format === 'ipad13' ? 66 : 82,
          width: spec.deviceW,
          height: spec.deviceH,
          borderRadius: spec.deviceRadius,
          background: isLight ? '#E7E4DC' : '#161922',
          border: `2px solid ${isLight ? 'rgba(11,13,17,0.16)' : 'rgba(255,255,255,0.18)'}`,
          padding: spec.bezel,
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: spec.deviceRadius - spec.bezel,
            overflow: 'hidden',
            position: 'relative',
            border: `1px solid ${c.line}`,
          }}
        >
          <div
            style={{
              width: innerW,
              height: innerH,
              transform: `scale(${spec.scale})`,
              transformOrigin: 'top left',
            }}
          >
            <MockAppScreen
              screenId={screenId}
              tablet={spec.tablet}
              styleVariant={spec.statusVariant}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

/** Google Play 1024x500 Feature Graphic — OLED Obsidian 5.1 Swiss instrument layout. */
export const PlayFeatureGraphic: React.FC = () => (
  <div
    style={{
      width: 1024,
      height: 500,
      background: DARK.bg,
      color: DARK.text,
      fontFamily: FONT_SANS,
      display: 'grid',
      gridTemplateColumns: '1.12fr 0.88fr',
      gap: 32,
      padding: '44px 52px',
      overflow: 'hidden',
      position: 'relative',
      fontVariantNumeric: 'tabular-nums lining-nums',
    }}
  >
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage:
          'linear-gradient(rgba(255,255,255,0.022) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.022) 1px, transparent 1px)',
        backgroundSize: '64px 64px',
      }}
    />

    <div
      style={{
        position: 'relative',
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <NetaMark size={40} uid="fg-mark" />
          <span style={{ fontSize: 25, fontWeight: 700, letterSpacing: '-0.03em' }}>Neta</span>
          <span
            style={{
              marginLeft: 6,
              fontSize: 12,
              fontWeight: 600,
              color: DARK.positive,
              padding: '4px 10px',
              borderRadius: 999,
              border: '1px solid rgba(52,211,153,0.30)',
              background: 'rgba(52,211,153,0.10)',
            }}
          >
            Sıfır şifre · %100 cihaz içi
          </span>
        </div>

        <h1
          style={{
            margin: '24px 0 0',
            fontSize: 54,
            fontWeight: 700,
            lineHeight: 1.04,
            letterSpacing: '-0.04em',
          }}
        >
          Paranın en net hâli.
        </h1>

        <p
          style={{
            margin: '16px 0 0',
            fontSize: 18,
            lineHeight: 1.4,
            color: DARK.textMuted,
            maxWidth: 460,
          }}
        >
          10 Türk bankasının PDF ekstrelerini cihazında kuruşuna kadar doğrula; nakit akışı, faiz
          radarı ve varlıklarını tek ölçü aletinde izle.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, alignItems: 'center' }}>
        {BANKS_10.slice(0, 5).map((b) => (
          <span
            key={b}
            style={{
              fontSize: 11.5,
              fontWeight: 550,
              color: DARK.textMuted,
              padding: '4px 9px',
              borderRadius: 999,
              border: `1px solid ${DARK.line}`,
              background: DARK.bgRaised,
              whiteSpace: 'nowrap',
            }}
          >
            {b}
          </span>
        ))}
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            color: DARK.positive,
            padding: '4px 9px',
            borderRadius: 999,
            border: '1px solid rgba(52,211,153,0.28)',
            background: 'rgba(52,211,153,0.08)',
            whiteSpace: 'nowrap',
          }}
        >
          +5 banka &amp; CSV
        </span>
      </div>
    </div>

    <div
      style={{
        position: 'relative',
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          background: DARK.bgRaised,
          border: `1px solid ${DARK.lineStrong}`,
          borderRadius: 18,
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: DARK.textMuted }}>Gelirden kalan · Örnek</span>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 650,
              color: DARK.positive,
              padding: '3px 9px',
              borderRadius: 999,
              background: 'rgba(52,211,153,0.12)',
              border: '1px solid rgba(52,211,153,0.28)',
            }}
          >
            0 B sunucuya
          </span>
        </div>

        <div style={{ fontSize: 42, fontWeight: 700, color: DARK.positive, letterSpacing: '-0.036em', lineHeight: 1.05 }}>
          {SYNTHETIC.residualInt}
          <span style={{ fontSize: 24, opacity: 0.72 }}>{SYNTHETIC.residualCents}</span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            borderRadius: 10,
            background: DARK.bgSunken,
            border: `1px solid ${DARK.line}`,
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '10px 12px' }}>
            <div style={{ fontSize: 11.5, color: DARK.textFaint }}>Gelir</div>
            <div style={{ fontSize: 17, fontWeight: 650, color: DARK.positive, marginTop: 2 }}>
              {SYNTHETIC.incomeTotal}
            </div>
          </div>
          <div style={{ padding: '10px 12px', borderLeft: `1px solid ${DARK.line}` }}>
            <div style={{ fontSize: 11.5, color: DARK.textFaint }}>Net harcama</div>
            <div style={{ fontSize: 17, fontWeight: 650, color: DARK.negative, marginTop: 2 }}>
              {SYNTHETIC.spendTotal}
            </div>
          </div>
        </div>

        <svg viewBox="0 0 360 112" width="100%" height="106" fill="none">
          <defs>
            <linearGradient id="fg-g1" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.45" /><stop offset="100%" stopColor="#F4728A" stopOpacity="0.55" /></linearGradient>
            <linearGradient id="fg-g2" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.42" /><stop offset="100%" stopColor="#D4AF6A" stopOpacity="0.52" /></linearGradient>
            <linearGradient id="fg-g3" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.40" /><stop offset="100%" stopColor="#38BDF8" stopOpacity="0.56" /></linearGradient>
            <linearGradient id="fg-g4" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.52" /><stop offset="100%" stopColor="#34D399" stopOpacity="0.62" /></linearGradient>
          </defs>
          <rect x="0" y="6" width="8" height="100" rx="3" fill="#34D399" />
          <path d="M8 8 C100 8, 128 6, 212 6 L212 34 C128 34, 100 36, 8 36 Z" fill="url(#fg-g1)" />
          <path d="M8 38 C100 38, 128 40, 212 40 L212 62 C128 62, 100 60, 8 60 Z" fill="url(#fg-g2)" />
          <path d="M8 62 C100 62, 128 68, 212 68 L212 78 C128 78, 100 72, 8 72 Z" fill="url(#fg-g3)" />
          <path d="M8 74 C100 74, 128 84, 212 84 L212 106 C128 106, 100 106, 8 106 Z" fill="url(#fg-g4)" />
          <rect x="212" y="6" width="7" height="28" rx="3" fill="#F4728A" />
          <rect x="212" y="40" width="7" height="22" rx="3" fill="#D4AF6A" />
          <rect x="212" y="68" width="7" height="10" rx="3" fill="#38BDF8" />
          <rect x="212" y="84" width="7" height="22" rx="3" fill="#34D399" />
          <text x="228" y="24" fill="#F5F7FA" fontSize="12" fontWeight="600">Kira &amp; Aidat · ₺21,4K</text>
          <text x="228" y="55" fill="#F5F7FA" fontSize="12" fontWeight="600">Market · ₺14,3K</text>
          <text x="228" y="77" fill="#38BDF8" fontSize="11" fontWeight="600">Abonelik · ₺1,8K</text>
          <text x="228" y="99" fill="#34D399" fontSize="12" fontWeight="600">Kalan · ₺21,7K</text>
        </svg>

        <div
          style={{
            borderTop: `1px solid ${DARK.line}`,
            paddingTop: 10,
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11.5,
            color: DARK.textFaint,
          }}
        >
          <span>Kuruş mutabakatı doğrulandı</span>
          <span>iOS · Android · Web</span>
        </div>
      </div>
    </div>
  </div>
);
