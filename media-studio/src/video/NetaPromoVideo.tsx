import React from 'react';
import '@fontsource-variable/geist';
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { NetaMark } from '../components/MockScreens';
import { BANKS_10, DARK, FONT_MONO, FONT_SANS, LIGHT, SYNTHETIC } from '../tokens';

export type PromoVariant = 'appPreview' | 'reels';

const fadeSlide = (frame: number, fps: number, start = 0, distance = 36) => {
  const p = spring({
    frame: Math.max(0, frame - start),
    fps,
    config: { damping: 18, stiffness: 130, mass: 0.9 },
  });
  return {
    opacity: interpolate(p, [0, 1], [0, 1]),
    transform: `translateY(${interpolate(p, [0, 1], [distance, 0])}px)`,
  };
};

const sceneFade = (frame: number, duration: number) => {
  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [duration - 10, duration], [1, 0], { extrapolateLeft: 'clamp' });
  return Math.min(fadeIn, fadeOut);
};

/** 30.00s (900f @ 30fps) native-resolution promo video. Synthetic Turkish data, zero hardcoded subscription prices. */
export const NetaPromoVideo: React.FC<{ variant: PromoVariant }> = ({ variant }) => {
  const { width } = useVideoConfig();
  const s = width / 1080; // 1.0 for Reels 1080x1920, ~0.8204 for App Preview 886x1920

  return (
    <AbsoluteFill
      style={{
        background: DARK.bg,
        color: DARK.text,
        fontFamily: FONT_SANS,
        fontVariantNumeric: 'tabular-nums lining-nums',
        overflow: 'hidden',
      }}
    >
      {/* Subtle hairline grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.024) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.024) 1px, transparent 1px)',
          backgroundSize: `${Math.round(90 * s)}px ${Math.round(90 * s)}px`,
        }}
      />

      {/* Scene 1: 0.0–4.5s (0–135f) Hook */}
      <Sequence from={0} durationInFrames={135}>
        <SceneHook s={s} duration={135} />
      </Sequence>

      {/* Scene 2: 4.5–10.5s (135–315f) On-Device PDF */}
      <Sequence from={135} durationInFrames={180}>
        <ScenePdf s={s} duration={180} />
      </Sequence>

      {/* Scene 3: 10.5–16.5s (315–495f) Sankey Cashflow */}
      <Sequence from={315} durationInFrames={180}>
        <SceneSankey s={s} duration={180} />
      </Sequence>

      {/* Scene 4: 16.5–21.5s (495–645f) Heatmap & Fee Radar (Light contrast moment!) */}
      <Sequence from={495} durationInFrames={150}>
        <SceneTakvim s={s} duration={150} />
      </Sequence>

      {/* Scene 5: 21.5–26.0s (645–780f) What-If & Privacy Mask */}
      <Sequence from={645} durationInFrames={135}>
        <SceneWhatIfPrivacy s={s} duration={135} />
      </Sequence>

      {/* Scene 6: 26.0–30.0s (780–900f) Brand outro (store-policy safe, neutral copy) */}
      <Sequence from={780} durationInFrames={120}>
        <SceneOutro s={s} duration={120} />
      </Sequence>

      {/* Top minimal progress hairline */}
      <ProgressHairline variant={variant} />
    </AbsoluteFill>
  );
};

const ProgressHairline: React.FC<{ variant: PromoVariant }> = ({ variant }) => {
  const frame = useCurrentFrame();
  const pct = interpolate(frame, [0, 900], [0, 100], { extrapolateRight: 'clamp' });
  const inLight = frame >= 495 && frame < 645;
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: variant === 'appPreview' ? 5 : 6,
        background: inLight ? 'rgba(11,13,17,0.08)' : 'rgba(255,255,255,0.08)',
      }}
    >
      <div
        style={{
          height: '100%',
          width: `${pct}%`,
          background: inLight ? LIGHT.positive : DARK.positive,
        }}
      />
    </div>
  );
};

const SceneHook: React.FC<{ s: number; duration: number }> = ({ s, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alpha = sceneFade(frame, duration);
  const amountVal = Math.round(interpolate(frame, [28, 95], [0, 21715], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  const formatted = amountVal.toLocaleString('tr-TR');

  return (
    <AbsoluteFill
      style={{
        opacity: alpha,
        padding: `${170 * s}px ${74 * s}px`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        textAlign: 'center',
      }}
    >
      <div style={{ ...fadeSlide(frame, fps, 0, 24), display: 'flex', alignItems: 'center', gap: 18 * s }}>
        <NetaMark size={Math.round(92 * s)} uid="v-hook-m" />
        <span style={{ fontSize: 64 * s, fontWeight: 700, letterSpacing: '-0.04em' }}>Neta</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 * s }}>
        <div
          style={{
            ...fadeSlide(frame, fps, 8, 22),
            fontSize: 28 * s,
            fontWeight: 600,
            color: DARK.positive,
            padding: `${12 * s}px ${26 * s}px`,
            borderRadius: 999,
            border: '1px solid rgba(52,211,153,0.32)',
            background: 'rgba(52,211,153,0.10)',
          }}
        >
          Banka şifresi istemez · 10 Türk bankası
        </div>
        <h1
          style={{
            ...fadeSlide(frame, fps, 14, 34),
            margin: 0,
            fontSize: 88 * s,
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: '-0.042em',
            maxWidth: 920 * s,
          }}
        >
          Paranın en net hâli.
        </h1>
      </div>

      {/* Live rolling readout card */}
      <div
        style={{
          ...fadeSlide(frame, fps, 24, 48),
          width: '100%',
          background: DARK.bgRaised,
          border: `1px solid ${DARK.lineStrong}`,
          borderRadius: 32 * s,
          padding: `${46 * s}px ${44 * s}px`,
          textAlign: 'left',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 30 * s, color: DARK.textMuted }}>Gelirden kalan · Örnek Kasım</span>
          <span style={{ fontSize: 26 * s, color: DARK.positive, fontWeight: 650 }}>%31,7</span>
        </div>
        <div
          style={{
            marginTop: 18 * s,
            fontSize: 108 * s,
            fontWeight: 700,
            letterSpacing: '-0.04em',
            color: DARK.positive,
            lineHeight: 1.02,
          }}
        >
          ₺{formatted}
          <span style={{ fontSize: 60 * s, opacity: 0.72 }}>,40</span>
        </div>
        <div
          style={{
            marginTop: 34 * s,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            borderRadius: 20 * s,
            background: DARK.bgSunken,
            border: `1px solid ${DARK.line}`,
          }}
        >
          <div style={{ padding: `${24 * s}px ${28 * s}px` }}>
            <div style={{ fontSize: 24 * s, color: DARK.textFaint }}>Gelir</div>
            <div style={{ fontSize: 40 * s, fontWeight: 650, color: DARK.positive, marginTop: 6 * s }}>
              {SYNTHETIC.incomeTotal}
            </div>
          </div>
          <div style={{ padding: `${24 * s}px ${28 * s}px`, borderLeft: `1px solid ${DARK.line}` }}>
            <div style={{ fontSize: 24 * s, color: DARK.textFaint }}>Net harcama</div>
            <div style={{ fontSize: 40 * s, fontWeight: 650, color: DARK.negative, marginTop: 6 * s }}>
              {SYNTHETIC.spendTotal}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const ScenePdf: React.FC<{ s: number; duration: number }> = ({ s, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alpha = sceneFade(frame, duration);
  const scanPct = interpolate(frame, [12, 90], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        opacity: alpha,
        padding: `${130 * s}px ${66 * s}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 34 * s,
      }}
    >
      <div style={{ textAlign: 'center', ...fadeSlide(frame, fps, 0, 26) }}>
        <div style={{ fontSize: 26 * s, fontWeight: 600, color: DARK.positive }}>%100 cihaz içi PDF</div>
        <h2 style={{ margin: `${14 * s}px 0 0`, fontSize: 72 * s, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1.06 }}>
          Banka şifresi istemez.
        </h2>
        <p style={{ margin: `${14 * s}px 0 0`, fontSize: 32 * s, color: DARK.textMuted }}>
          PDF ekstren sunucuya hiç gönderilmez.
        </p>
      </div>

      {/* File scan card */}
      <div
        style={{
          ...fadeSlide(frame, fps, 10, 32),
          background: DARK.bgRaised,
          border: `1px solid ${DARK.lineStrong}`,
          borderRadius: 28 * s,
          padding: `${32 * s}px ${34 * s}px`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 34 * s, fontWeight: 650 }}>Ekstre_Kasim.pdf</span>
          <span
            style={{
              fontFamily: FONT_MONO,
              fontSize: 24 * s,
              fontWeight: 650,
              color: DARK.positive,
              padding: `${8 * s}px ${18 * s}px`,
              borderRadius: 999,
              border: '1px solid rgba(52,211,153,0.32)',
              background: 'rgba(52,211,153,0.10)',
            }}
          >
            0 B sunucuya
          </span>
        </div>
        <div
          style={{
            marginTop: 22 * s,
            height: 14 * s,
            borderRadius: 999,
            background: DARK.bgSunken,
            overflow: 'hidden',
          }}
        >
          <div style={{ width: `${scanPct}%`, height: '100%', background: DARK.positive, borderRadius: 999 }} />
        </div>
        <div
          style={{
            marginTop: 26 * s,
            display: 'flex',
            flexDirection: 'column',
            gap: 18 * s,
          }}
        >
          {SYNTHETIC.pdfRows.map((r, i) => (
            <div
              key={r.id}
              style={{
                ...fadeSlide(frame, fps, 28 + i * 16, 22),
                display: 'flex',
                alignItems: 'center',
                gap: 18 * s,
                padding: `${16 * s}px ${20 * s}px`,
                borderRadius: 18 * s,
                background: DARK.bgSunken,
                border: `1px solid ${DARK.line}`,
              }}
            >
              <div
                style={{
                  width: 60 * s,
                  height: 60 * s,
                  borderRadius: 16 * s,
                  background: r.badgeBg,
                  color: r.badgeColor,
                  fontSize: 24 * s,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {r.badge}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 30 * s, fontWeight: 600 }}>{r.merchant}</div>
                <div style={{ fontSize: 22 * s, color: DARK.textFaint }}>{r.meta}</div>
              </div>
              <span style={{ fontSize: 30 * s, fontWeight: 650 }}>{r.amount}</span>
            </div>
          ))}
        </div>
        <div
          style={{
            ...fadeSlide(frame, fps, 95, 16),
            marginTop: 24 * s,
            padding: `${18 * s}px ${22 * s}px`,
            borderRadius: 16 * s,
            background: 'rgba(52,211,153,0.10)',
            border: '1px solid rgba(52,211,153,0.28)',
            color: DARK.positive,
            fontSize: 27 * s,
            fontWeight: 650,
            textAlign: 'center',
          }}
        >
          ✓ 0,00 ₺ fark · Kuruş mutabakatı doğrulandı
        </div>
      </div>

      {/* 10 banks pill cloud */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 * s }}>
        {BANKS_10.map((b, i) => (
          <span
            key={b}
            style={{
              ...fadeSlide(frame, fps, 22 + i * 5, 14),
              fontSize: 24 * s,
              fontWeight: 550,
              color: DARK.textMuted,
              padding: `${10 * s}px ${20 * s}px`,
              borderRadius: 999,
              background: DARK.bgRaised,
              border: `1px solid ${DARK.line}`,
            }}
          >
            {b}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SceneSankey: React.FC<{ s: number; duration: number }> = ({ s, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alpha = sceneFade(frame, duration);
  const clipPct = interpolate(frame, [16, 100], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        opacity: alpha,
        padding: `${140 * s}px ${66 * s}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 36 * s,
      }}
    >
      <div style={{ textAlign: 'center', ...fadeSlide(frame, fps, 0, 26) }}>
        <div style={{ fontSize: 26 * s, fontWeight: 600, color: DARK.positive }}>Nakit Akışı · Sankey</div>
        <h2 style={{ margin: `${14 * s}px 0 0`, fontSize: 72 * s, fontWeight: 700, letterSpacing: '-0.04em' }}>
          Paran nereye aktı?
        </h2>
        <p style={{ margin: `${14 * s}px 0 0`, fontSize: 32 * s, color: DARK.textMuted }}>
          Maaştan kira, market ve birikime her kuruş görünür.
        </p>
      </div>

      <div
        style={{
          ...fadeSlide(frame, fps, 10, 32),
          background: DARK.bgRaised,
          border: `1px solid ${DARK.lineStrong}`,
          borderRadius: 28 * s,
          padding: `${40 * s}px ${32 * s}px`,
        }}
      >
        <div style={{ clipPath: `inset(0 ${100 - clipPct}% 0 0)` }}>
          <svg viewBox="0 0 445 260" width="100%" style={{ display: 'block', height: 540 * s }} fill="none">
            <defs>
              <linearGradient id="vs-rent" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.45" /><stop offset="100%" stopColor="#F4728A" stopOpacity="0.62" /></linearGradient>
              <linearGradient id="vs-market" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.42" /><stop offset="100%" stopColor="#D4AF6A" stopOpacity="0.62" /></linearGradient>
              <linearGradient id="vs-dining" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.38" /><stop offset="100%" stopColor="#FBBF24" stopOpacity="0.58" /></linearGradient>
              <linearGradient id="vs-sub" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.38" /><stop offset="100%" stopColor="#38BDF8" stopOpacity="0.62" /></linearGradient>
              <linearGradient id="vs-left" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#34D399" stopOpacity="0.58" /><stop offset="100%" stopColor="#34D399" stopOpacity="0.72" /></linearGradient>
            </defs>
            <rect x="6" y="10" width="12" height="176" rx="4" fill="#34D399" />
            <rect x="6" y="196" width="12" height="54" rx="4" fill="#10B981" />
            <path d="M18 14 C104 14, 136 10, 222 10 L222 76 C136 76, 104 80, 18 80 Z" fill="url(#vs-rent)" />
            <path d="M18 82 C104 82, 136 86, 222 86 L222 132 C136 132, 104 128, 18 128 Z" fill="url(#vs-market)" />
            <path d="M18 130 C104 130, 136 142, 222 142 L222 168 C136 168, 104 156, 18 156 Z" fill="url(#vs-dining)" />
            <path d="M18 158 C104 158, 136 178, 222 178 L222 192 C136 192, 104 172, 18 172 Z" fill="url(#vs-sub)" />
            <path d="M18 174 C104 174, 136 202, 222 202 L222 252 C136 252, 104 248, 18 248 Z" fill="url(#vs-left)" />
            <rect x="222" y="10" width="10" height="66" rx="3" fill="#F4728A" />
            <rect x="222" y="86" width="10" height="46" rx="3" fill="#D4AF6A" />
            <rect x="222" y="142" width="10" height="26" rx="3" fill="#FBBF24" />
            <rect x="222" y="178" width="10" height="14" rx="3" fill="#38BDF8" />
            <rect x="222" y="202" width="10" height="50" rx="3" fill="#34D399" />
            <text x="246" y="38" fill="#F5F7FA" fontSize="15.5" fontWeight="650">Kira &amp; Aidat</text>
            <text x="246" y="58" fill="#98A1AE" fontSize="13.5">₺21.400 · %31</text>
            <text x="246" y="106" fill="#F5F7FA" fontSize="15.5" fontWeight="650">Market</text>
            <text x="246" y="125" fill="#98A1AE" fontSize="13.5">₺14.250 · %21</text>
            <text x="246" y="160" fill="#F5F7FA" fontSize="14.5" fontWeight="600">Yeme &amp; İçme · ₺6.890</text>
            <text x="246" y="190" fill="#38BDF8" fontSize="13.5" fontWeight="600">Abonelik · ₺1.840</text>
            <text x="246" y="224" fill="#34D399" fontSize="15.5" fontWeight="700">Gelirden kalan</text>
            <text x="246" y="244" fill="#98A1AE" fontSize="13.5">₺21.715,40 · %32</text>
          </svg>
        </div>
      </div>

      {/* Category breakdown strip */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 * s }}>
        {SYNTHETIC.categories.map((cat, i) => (
          <div
            key={cat.label}
            style={{
              ...fadeSlide(frame, fps, 60 + i * 10, 18),
              background: DARK.bgRaised,
              border: `1px solid ${DARK.line}`,
              borderRadius: 20 * s,
              padding: `${24 * s}px ${26 * s}px`,
            }}
          >
            <div style={{ fontSize: 24 * s, color: DARK.textMuted }}>{cat.label}</div>
            <div style={{ fontSize: 38 * s, fontWeight: 700, marginTop: 6 * s, color: cat.color }}>{cat.amount}</div>
            <div style={{ fontSize: 22 * s, color: DARK.textFaint, marginTop: 4 * s }}>Önceki aya göre {cat.delta}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Scene 4 uses Warm Stone Porcelain LIGHT theme for unmistakable visual rhythm! */
const SceneTakvim: React.FC<{ s: number; duration: number }> = ({ s, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alpha = sceneFade(frame, duration);

  return (
    <AbsoluteFill
      style={{
        opacity: alpha,
        background: LIGHT.bg,
        color: LIGHT.text,
        padding: `${136 * s}px ${66 * s}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 34 * s,
      }}
    >
      <div style={{ textAlign: 'center', ...fadeSlide(frame, fps, 0, 24) }}>
        <div style={{ fontSize: 26 * s, fontWeight: 600, color: LIGHT.negative }}>Isı haritası &amp; Faiz radarı</div>
        <h2 style={{ margin: `${14 * s}px 0 0`, fontSize: 70 * s, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1.06 }}>
          Gizli faiz ve aidatı yakala.
        </h2>
      </div>

      {/* Heatmap card */}
      <div
        style={{
          ...fadeSlide(frame, fps, 8, 28),
          background: LIGHT.bgRaised,
          border: `1px solid ${LIGHT.line}`,
          borderRadius: 28 * s,
          padding: `${32 * s}px`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 * s }}>
          <span style={{ fontSize: 30 * s, fontWeight: 650 }}>{SYNTHETIC.periodLabel}</span>
          <span style={{ fontSize: 22 * s, color: LIGHT.textMuted }}>Az → Yoğun</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 12 * s }}>
          {SYNTHETIC.calendarLevels.map((lvl, idx) => {
            const day = idx - 2;
            const valid = day >= 1 && day <= 30;
            const show = frame > idx * 1.6;
            return (
              <div
                key={idx}
                style={{
                  height: 82 * s,
                  borderRadius: 16 * s,
                  background: valid && show ? LIGHT.heat[lvl] : 'transparent',
                  border: valid ? `1px solid ${LIGHT.line}` : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 28 * s,
                  fontWeight: 600,
                  color: lvl >= 4 && show ? '#FFFFFF' : LIGHT.text,
                  opacity: show ? 1 : 0.2,
                }}
              >
                {valid ? day : ''}
              </div>
            );
          })}
        </div>
      </div>

      {/* Fee Leakage Alert */}
      <div
        style={{
          ...fadeSlide(frame, fps, 42, 32),
          background: LIGHT.bgRaised,
          border: `1.5px solid rgba(200,30,69,0.28)`,
          borderRadius: 28 * s,
          padding: `${34 * s}px ${36 * s}px`,
        }}
      >
        <div style={{ fontSize: 26 * s, fontWeight: 600, color: LIGHT.warning }}>
          Ekstrede tespit edilen maliyet sızıntısı
        </div>
        <div style={{ fontSize: 78 * s, fontWeight: 700, color: LIGHT.negative, letterSpacing: '-0.04em', marginTop: 8 * s }}>
          {SYNTHETIC.feeLeakageTotal}
        </div>
        <div style={{ marginTop: 18 * s, display: 'flex', justifyContent: 'space-between', fontSize: 28 * s, color: LIGHT.textMuted }}>
          <span>Yıllık kart üyelik aidatı</span>
          <strong style={{ color: LIGHT.text }}>{SYNTHETIC.cardAnnualFee}</strong>
        </div>
        <div style={{ marginTop: 10 * s, display: 'flex', justifyContent: 'space-between', fontSize: 28 * s, color: LIGHT.textMuted }}>
          <span>Dönem faizi + KKDF / BSMV</span>
          <strong style={{ color: LIGHT.text }}>{SYNTHETIC.kkdfBsmvInterest}</strong>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SceneWhatIfPrivacy: React.FC<{ s: number; duration: number }> = ({ s, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alpha = sceneFade(frame, duration);
  const masked = frame >= 76;

  return (
    <AbsoluteFill
      style={{
        opacity: alpha,
        padding: `${136 * s}px ${66 * s}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 34 * s,
      }}
    >
      <div style={{ textAlign: 'center', ...fadeSlide(frame, fps, 0, 24) }}>
        <div style={{ fontSize: 26 * s, fontWeight: 600, color: DARK.gold }}>What-If &amp; Gizlilik</div>
        <h2 style={{ margin: `${14 * s}px 0 0`, fontSize: 70 * s, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1.06 }}>
          {masked ? 'Tek dokunuşla gizle.' : '12 ay sonrasını ölç.'}
        </h2>
      </div>

      {/* Waterfall */}
      <div
        style={{
          ...fadeSlide(frame, fps, 8, 28),
          background: DARK.bgRaised,
          border: `1px solid ${DARK.lineStrong}`,
          borderRadius: 28 * s,
          padding: `${38 * s}px ${32 * s}px ${56 * s}px`,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28 * s, marginBottom: 24 * s }}>
          <span style={{ fontWeight: 650 }}>12 ay tasarruf şelalesi</span>
          <span style={{ color: DARK.positive, fontWeight: 700 }}>{masked ? '••••' : '₺690K'}</span>
        </div>
        <div style={{ height: 340 * s, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 20 * s, alignItems: 'end', position: 'relative' }}>
          {SYNTHETIC.waterfall.map((w, i) => {
            const max = 820;
            const grow = spring({ frame: Math.max(0, frame - 12 - i * 8), fps, config: { damping: 16, stiffness: 120 } });
            const bottomPct = (Math.min(w.start, w.end) / max) * 100;
            const heightPct = (Math.abs(w.end - w.start) / max) * 100 * grow;
            return (
              <div key={w.label} style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div
                  style={{
                    position: 'absolute',
                    bottom: `${bottomPct}%`,
                    height: `${heightPct}%`,
                    width: '78%',
                    borderRadius: 12 * s,
                    background: w.color,
                    display: 'flex',
                    justifyContent: 'center',
                  }}
                >
                  <span style={{ position: 'absolute', top: -38 * s, fontSize: 22 * s, fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {masked ? '•••' : w.display}
                  </span>
                </div>
                <span style={{ position: 'absolute', bottom: -40 * s, fontSize: 20 * s, color: DARK.textMuted, whiteSpace: 'nowrap' }}>
                  {w.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Portfolio + Privacy Mask */}
      <div
        style={{
          ...fadeSlide(frame, fps, 24, 24),
          background: DARK.bgRaised,
          border: `1px solid ${masked ? 'rgba(52,211,153,0.45)' : DARK.line}`,
          borderRadius: 28 * s,
          padding: `${32 * s}px ${34 * s}px`,
          display: 'flex',
          flexDirection: 'column',
          gap: 18 * s,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 30 * s, fontWeight: 650 }}>Altın, gümüş &amp; döviz</span>
          <span
            style={{
              fontSize: 24 * s,
              fontWeight: 650,
              color: masked ? DARK.positive : DARK.textMuted,
              padding: `${6 * s}px ${16 * s}px`,
              borderRadius: 999,
              border: `1px solid ${masked ? 'rgba(52,211,153,0.35)' : DARK.line}`,
              background: masked ? 'rgba(52,211,153,0.12)' : DARK.bgSunken,
            }}
          >
            {masked ? 'Gizlilik maskesi açık' : 'ECB referans kuru'}
          </span>
        </div>
        <div style={{ fontSize: 64 * s, fontWeight: 700, letterSpacing: masked ? '0.1em' : '-0.03em' }}>
          {masked ? '••••••••' : SYNTHETIC.portfolioTotal}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 26 * s, color: DARK.textMuted }}>
          <span>Gram Altın · {masked ? '••' : SYNTHETIC.goldGrams}</span>
          <span>USD · {masked ? '••••' : SYNTHETIC.usdAmount}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SceneOutro: React.FC<{ s: number; duration: number }> = ({ s, duration }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const alpha = sceneFade(frame, duration);

  return (
    <AbsoluteFill
      style={{
        opacity: alpha,
        padding: `${160 * s}px ${76 * s}px`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 36 * s,
      }}
    >
      <div style={fadeSlide(frame, fps, 0, 26)}>
        <NetaMark size={Math.round(168 * s)} uid="v-outro-m" />
      </div>
      <div style={{ ...fadeSlide(frame, fps, 10, 28) }}>
        <div style={{ fontSize: 96 * s, fontWeight: 700, letterSpacing: '-0.045em', lineHeight: 1 }}>
          Neta
        </div>
        <div style={{ marginTop: 18 * s, fontSize: 44 * s, fontWeight: 500, color: DARK.textMuted, letterSpacing: '-0.02em' }}>
          Paranın en net hâli.
        </div>
      </div>
      <div
        style={{
          ...fadeSlide(frame, fps, 22, 22),
          display: 'flex',
          flexDirection: 'column',
          gap: 14 * s,
          marginTop: 22 * s,
        }}
      >
        <div
          style={{
            fontSize: 30 * s,
            fontWeight: 600,
            color: DARK.positive,
            padding: `${14 * s}px ${30 * s}px`,
            borderRadius: 999,
            border: '1px solid rgba(52,211,153,0.32)',
            background: 'rgba(52,211,153,0.10)',
          }}
        >
          Banka şifresi istemez · 10 Türk bankası
        </div>
        <div style={{ fontSize: 28 * s, color: DARK.textFaint }}>
          Reklamsız · %100 cihaz içi PDF · iOS &amp; Android
        </div>
      </div>
    </AbsoluteFill>
  );
};
