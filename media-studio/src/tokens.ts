export const DARK = {
  bg: '#050608',
  bgRaised: '#0C0E12',
  bgSunken: '#13161C',
  bgHover: '#1A1E26',
  line: 'rgba(255, 255, 255, 0.085)',
  lineStrong: 'rgba(255, 255, 255, 0.17)',
  text: '#F5F7FA',
  textMuted: '#98A1AE',
  textFaint: '#768090',
  cta: '#F5F7FA',
  ctaText: '#050608',
  positive: '#34D399',
  negative: '#F4728A',
  warning: '#FBBF24',
  gold: '#D4AF6A',
  info: '#38BDF8',
  seriesIncome: '#34D399',
  seriesSpend: '#F4728A',
  seriesNeutral: '#94A3B8',
  heat: [
    'rgba(255,255,255,0.035)',
    'rgba(244,114,138,0.16)',
    'rgba(244,114,138,0.34)',
    'rgba(244,114,138,0.52)',
    'rgba(244,114,138,0.72)',
  ],
} as const;

export const LIGHT = {
  bg: '#F5F4EF',
  bgRaised: '#FFFFFF',
  bgSunken: '#ECE9E1',
  bgHover: '#E5E1D8',
  line: 'rgba(11, 13, 17, 0.085)',
  lineStrong: 'rgba(11, 13, 17, 0.18)',
  text: '#0B0D11',
  textMuted: '#525965',
  textFaint: '#676F7D',
  cta: '#0B0D11',
  ctaText: '#FFFFFF',
  positive: '#047857',
  negative: '#C81E45',
  warning: '#B45309',
  gold: '#9A6B1A',
  info: '#0369A1',
  seriesIncome: '#047857',
  seriesSpend: '#C81E45',
  seriesNeutral: '#475569',
  heat: [
    'rgba(11,13,17,0.035)',
    'rgba(200,30,69,0.11)',
    'rgba(200,30,69,0.26)',
    'rgba(200,30,69,0.46)',
    'rgba(200,30,69,0.72)',
  ],
} as const;

export const FONT_SANS =
  "'Geist Variable', -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, sans-serif";
export const FONT_MONO =
  "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

export const BANKS_10 = [
  'Akbank',
  'Garanti BBVA',
  'İş Bankası',
  'VakıfBank',
  'Halkbank',
  'QNB',
  'Enpara',
  'Albaraka Türk',
  'Dünya Katılım',
  'TOM Bank',
] as const;

/** 100% synthetic non-round Turkish dataset (0 PII, 0 hardcoded subscription prices). */
export const SYNTHETIC = {
  periodLabel: 'Kasım 2026',
  incomeTotal: '₺68.420,00',
  incomeSalary: '₺54.420,00',
  incomeExtra: '₺14.000,00',
  spendTotal: '₺46.704,60',
  residualTotal: '₺21.715,40',
  residualInt: '₺21.715',
  residualCents: ',40',
  savingsRate: '%31,7',
  budgetTarget: '₺52.000',
  budgetUsedPct: '%89,8',
  rent: '₺21.400',
  market: '₺14.250',
  dining: '₺6.890',
  subscriptions: '₺1.840',
  otherSpend: '₺2.324,60',
  feeLeakageTotal: '₺1.428,50',
  cardAnnualFee: '₺849,00',
  kkdfBsmvInterest: '₺579,50',
  goldGrams: '32,5 g',
  goldVal: '₺214.500',
  usdAmount: '$3.400',
  usdVal: '₺136.000',
  eurAmount: '€1.250',
  eurVal: '₺54.250',
  portfolioTotal: '₺404.750',
  pdfRows: [
    {
      id: 'migros',
      badge: 'M',
      badgeBg: 'rgba(245, 158, 11, 0.16)',
      badgeColor: '#FBBF24',
      merchant: 'Migros Sanal Market',
      meta: 'Market · 18 Kas',
      amount: '−₺2.914,00',
      tag: null,
    },
    {
      id: 'netflix',
      badge: 'N',
      badgeBg: 'rgba(56, 189, 248, 0.16)',
      badgeColor: '#38BDF8',
      merchant: 'Netflix',
      meta: 'Abonelik · 16 Kas',
      amount: '−₺349,99',
      tag: 'Düzenli',
    },
    {
      id: 'spotify',
      badge: 'S',
      badgeBg: 'rgba(52, 211, 153, 0.16)',
      badgeColor: '#34D399',
      merchant: 'Spotify',
      meta: 'Abonelik · 14 Kas',
      amount: '−₺99,99',
      tag: 'Düzenli',
    },
    {
      id: 'shell',
      badge: 'SH',
      badgeBg: 'rgba(244, 114, 138, 0.16)',
      badgeColor: '#F4728A',
      merchant: 'Shell Akaryakıt',
      meta: 'Ulaşım · 12 Kas',
      amount: '−₺1.840,00',
      tag: null,
    },
  ],
  categories: [
    { label: 'Kira & Aidat', amount: '₺21.400', pct: 46, delta: '+%2,1', color: '#F4728A', spark: [19, 20, 20, 21, 21, 21.4] },
    { label: 'Market & Gıda', amount: '₺14.250', pct: 31, delta: '−%6,4', color: '#D4AF6A', spark: [15.1, 14.8, 16.0, 15.3, 15.2, 14.25] },
    { label: 'Yeme & İçme', amount: '₺6.890', pct: 15, delta: '−%11,2', color: '#FBBF24', spark: [8.4, 7.9, 8.1, 7.4, 7.7, 6.89] },
    { label: 'Abonelik & Fatura', amount: '₺1.840', pct: 4, delta: '+%0,0', color: '#38BDF8', spark: [1.8, 1.8, 1.84, 1.84, 1.84, 1.84] },
  ],
  calendarLevels: [
    0, 0, 0, 1, 2, 1, 4,
    2, 1, 3, 2, 1, 3, 2,
    4, 1, 2, 1, 3, 2, 1,
    1, 2, 4, 2, 1, 3, 2,
    1, 0, 0, 0, 0, 0, 0,
  ],
  calendarEvents: {
    1: 'income',
    5: 'sub',
    12: 'cutoff',
    16: 'sub',
    22: 'payment',
    25: 'cutoff',
  } as Record<number, 'income' | 'sub' | 'cutoff' | 'payment'>,
  waterfall: [
    { label: 'Bugün', val: 405, start: 0, end: 405, display: '₺405K', color: '#94A3B8' },
    { label: 'Kart borcu', val: -47, start: 405, end: 358, display: '−₺47K', color: '#F4728A' },
    { label: 'Mevcut tempo', val: 260, start: 358, end: 618, display: '+₺260K', color: '#34D399' },
    { label: 'Ek tasarruf', val: 72, start: 618, end: 690, display: '+₺72K', color: '#38BDF8' },
    { label: '12 ay sonu', val: 690, start: 0, end: 690, display: '₺690K', color: '#34D399' },
  ],
} as const;

export type ScreenId =
  | 'kokpit'
  | 'pdf'
  | 'sankey'
  | 'takvim'
  | 'whatif'
  | 'gizlilik';

export interface FrameCopy {
  id: ScreenId;
  slug: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  theme: 'dark' | 'light';
}

export const FRAMES: readonly FrameCopy[] = [
  {
    id: 'kokpit',
    slug: '01-kokpit-bakiye',
    eyebrow: 'Neta 5.1 · Ölçü Aleti',
    headline: 'Paranın en net hâli.',
    subheadline: 'Gelir, net harcama ve gelirden kalan tek bakışta.',
    theme: 'dark',
  },
  {
    id: 'pdf',
    slug: '02-pdf-mutabakat',
    eyebrow: '10 Türk bankası · PDF & CSV',
    headline: 'Banka şifresi istemez.',
    subheadline: '10 Türk bankası PDF ekstresi %100 cihazında doğrulanır.',
    theme: 'dark',
  },
  {
    id: 'sankey',
    slug: '03-nakit-akisi-sankey',
    eyebrow: 'Nakit Akışı',
    headline: 'Paran nereye aktı?',
    subheadline: 'Etkileşimli Sankey nakit akışı ve kategori kırılımı.',
    theme: 'dark',
  },
  {
    id: 'takvim',
    slug: '04-takvim-faiz-radari',
    eyebrow: 'Açık Tema · Faiz Radarı',
    headline: 'Gizli faiz ve aidatı yakala.',
    subheadline: 'Harcama ısı haritası, KKDF/BSMV radarı ve taksit takvimi.',
    theme: 'light',
  },
  {
    id: 'whatif',
    slug: '05-whatif-varliklar',
    eyebrow: 'Gelecek & Varlıklar',
    headline: '12 ay sonrasını bugünden ölç.',
    subheadline: 'What-If tasarruf şelalesi ve altın, gümüş, döviz portföyü.',
    theme: 'dark',
  },
  {
    id: 'gizlilik',
    slug: '06-gizlilik-neta-pro',
    eyebrow: 'Gizlilik & Neta Pro',
    headline: 'Tek dokunuşla tam gizlilik.',
    subheadline: 'Bakiye maskesi, PIN kilidi, yerel yedek ve şeffaf Neta Pro.',
    theme: 'dark',
  },
];
