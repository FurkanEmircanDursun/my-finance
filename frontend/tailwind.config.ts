import type { Config } from 'tailwindcss'

/**
 * Mizan 4.0 — Obsidian & Warm Porcelain Equilibrium Design Tokens.
 * Every colour, radius, and motion curve resolves to CSS variables in
 * `src/styles/tokens.css`, unifying Dark (OLED Obsidian) and Light (Warm Porcelain)
 * with zero scattered `dark:` overrides.
 */
export default {
  future: {
    hoverOnlyWhenSupported: true,
  },
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        desktop: '1100px',
      },
      colors: {
        bg: 'var(--bg)',
        raised: 'var(--bg-raised)',
        elevated: 'var(--bg-elevated)',
        sunken: 'var(--bg-sunken)',
        hover: 'var(--bg-hover)',
        active: 'var(--bg-active)',
        glass: 'var(--bg-glass)',
        line: 'var(--line)',
        'line-strong': 'var(--line-strong)',
        ink: 'var(--text)',
        muted: 'var(--text-muted)',
        faint: 'var(--text-faint)',
        inverse: 'var(--text-inverse)',
        cta: {
          DEFAULT: 'var(--cta)',
          hover: 'var(--cta-hover)',
          text: 'var(--cta-text)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          hover: 'var(--accent-hover)',
          soft: 'var(--accent-soft)',
          border: 'var(--accent-border)',
          text: 'var(--accent-text)',
        },
        gold: {
          DEFAULT: 'var(--gold)',
          soft: 'var(--gold-soft)',
        },
        positive: {
          DEFAULT: 'var(--positive)',
          soft: 'var(--positive-soft)',
        },
        negative: {
          DEFAULT: 'var(--negative)',
          soft: 'var(--negative-soft)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          soft: 'var(--warning-soft)',
        },
        info: {
          DEFAULT: 'var(--info)',
          soft: 'var(--info-soft)',
        },
        'series-spend': 'var(--series-spend)',
        'series-income': 'var(--series-income)',
      },
      borderRadius: {
        xs: 'var(--radius-xs)',
        sm: 'var(--radius-sm)',
        DEFAULT: 'var(--radius)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        elevated: 'var(--shadow-elevated)',
        overlay: 'var(--shadow-overlay)',
        glow: 'var(--shadow-glow)',
      },
      fontFamily: {
        sans: [
          'Geist Variable',
          'Geist Fallback',
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Text',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        display: ['clamp(2.125rem, 4vw, 3.125rem)', { lineHeight: '1.06', letterSpacing: '-0.032em' }],
        hero: ['clamp(1.875rem, 3.4vw, 2.65rem)', { lineHeight: '1.08', letterSpacing: '-0.03em' }],
        figure: ['clamp(1.3rem, 1.9vw, 1.7rem)', { lineHeight: '1.14', letterSpacing: '-0.025em' }],
        title: ['1.03125rem', { lineHeight: '1.3', letterSpacing: '-0.016em' }],
        body: ['0.9375rem', { lineHeight: '1.52' }],
        label: ['0.78125rem', { lineHeight: '1.35', letterSpacing: '0em' }],
        micro: ['0.6875rem', { lineHeight: '1.25', letterSpacing: '0.02em' }],
      },
      transitionTimingFunction: {
        DEFAULT: 'var(--ease-out)',
        spring: 'var(--ease-spring)',
        smooth: 'var(--ease-out)',
        ios: 'var(--ease-ios)',
      },
      maxWidth: {
        app: '1200px',
      },
    },
  },
  plugins: [],
} satisfies Config
