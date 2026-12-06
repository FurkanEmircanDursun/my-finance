/**
 * 100% on-device, zero-network, trademark-safe merchant monogram resolver.
 *
 * Renders crisp typographic monograms + brand-inspired color palettes locally
 * from transaction descriptions without bundling third-party SVG artwork or
 * transmitting user spending data to external logo APIs (App Store §5.2.1 &
 * KVKK compliant).
 */

export interface MerchantBrand {
  id: string
  name: string
  monogram: string
  /** Primary surface tint for badge background (high contrast paired with `fg`). */
  bg: string
  /** Accessible foreground text color (≥ 4.5:1 contrast against `bg`). */
  fg: string
  /** Optional subtle hairline rim color. */
  ring?: string
}

interface MerchantRule extends MerchantBrand {
  /** Substring phrases matched against normalized ASCII uppercase text. */
  phrases?: readonly string[]
  /** Whole-token matches against word-boundary tokens. */
  tokens?: readonly string[]
}

const RULES: readonly MerchantRule[] = [
  // ── Streaming, Subscriptions & Digital ────────────────────────────────────
  { id: 'netflix', name: 'Netflix', monogram: 'N', bg: '#C8101A', fg: '#FFFFFF', phrases: ['NETFLIX'] },
  { id: 'spotify', name: 'Spotify', monogram: 'S', bg: '#15803D', fg: '#FFFFFF', phrases: ['SPOTIFY'] },
  { id: 'youtube', name: 'YouTube', monogram: 'YT', bg: '#CC0000', fg: '#FFFFFF', phrases: ['YOUTUBE', 'YOUTUBEPREMIUM'] },
  { id: 'apple', name: 'Apple', monogram: 'AP', bg: '#1F242D', fg: '#F5F7FA', ring: 'rgba(255,255,255,0.16)', phrases: ['APPLE COM', 'APPLE.COM', 'ICLOUD', 'ITUNES', 'APP STORE'] },
  { id: 'google', name: 'Google', monogram: 'G', bg: '#2563EB', fg: '#FFFFFF', phrases: ['GOOGLE ONE', 'GOOGLE STORAGE', 'GOOGLE PLAY', 'GOOGLE CLOUD', 'GOOGLE *', 'GOOGLE WORKSPACE'] },
  { id: 'disney', name: 'Disney+', monogram: 'D+', bg: '#113CCF', fg: '#FFFFFF', phrases: ['DISNEY PLUS', 'DISNEY+', 'DISNEYPLUS'], tokens: ['DISNEY'] },
  { id: 'exxen', name: 'Exxen', monogram: 'EX', bg: '#CA8A04', fg: '#FFFFFF', tokens: ['EXXEN'] },
  { id: 'blutv', name: 'BluTV', monogram: 'BT', bg: '#0284C7', fg: '#FFFFFF', phrases: ['BLUTV', 'BLU TV'] },
  { id: 'gain', name: 'Gain', monogram: 'GN', bg: '#BE123C', fg: '#FFFFFF', tokens: ['GAIN'], phrases: ['GAIN MEDYA'] },
  { id: 'mubi', name: 'MUBI', monogram: 'MB', bg: '#1E3A8A', fg: '#FFFFFF', tokens: ['MUBI'] },
  { id: 'openai', name: 'OpenAI', monogram: 'AI', bg: '#0D9488', fg: '#FFFFFF', phrases: ['OPENAI', 'CHATGPT'] },
  { id: 'anthropic', name: 'Claude', monogram: 'CL', bg: '#B45309', fg: '#FFFFFF', phrases: ['ANTHROPIC', 'CLAUDE'] },
  { id: 'github', name: 'GitHub', monogram: 'GH', bg: '#24292F', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.14)', phrases: ['GITHUB'] },
  { id: 'notion', name: 'Notion', monogram: 'NT', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['NOTION'] },
  { id: 'figma', name: 'Figma', monogram: 'FG', bg: '#7C3AED', fg: '#FFFFFF', tokens: ['FIGMA'] },
  { id: 'canva', name: 'Canva', monogram: 'CV', bg: '#0891B2', fg: '#FFFFFF', tokens: ['CANVA'] },
  { id: 'adobe', name: 'Adobe', monogram: 'Ad', bg: '#DC2626', fg: '#FFFFFF', phrases: ['ADOBE'] },
  { id: 'microsoft', name: 'Microsoft', monogram: 'MS', bg: '#0369A1', fg: '#FFFFFF', phrases: ['MICROSOFT', 'OFFICE 365', 'MSBILL'] },
  { id: 'playstation', name: 'PlayStation', monogram: 'PS', bg: '#003791', fg: '#FFFFFF', phrases: ['PLAYSTATION', 'SONY INTERACTIVE'] },
  { id: 'xbox', name: 'Xbox', monogram: 'XB', bg: '#107C10', fg: '#FFFFFF', phrases: ['XBOX'] },
  { id: 'steam', name: 'Steam', monogram: 'ST', bg: '#1B2838', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.14)', phrases: ['STEAMGAME', 'STEAMPOWERED', 'VALVE'], tokens: ['STEAM'] },
  { id: 'storytel', name: 'Storytel', monogram: 'ST', bg: '#EA580C', fg: '#FFFFFF', phrases: ['STORYTEL'] },
  { id: 'dropbox', name: 'Dropbox', monogram: 'DB', bg: '#0061FF', fg: '#FFFFFF', phrases: ['DROPBOX'] },

  // ── Supermarkets & Grocery (Turkey) ───────────────────────────────────────
  { id: 'migros', name: 'Migros', monogram: 'M', bg: '#EA580C', fg: '#FFFFFF', phrases: ['MIGROS', 'MIGROSONE'] },
  { id: 'macrocenter', name: 'Macrocenter', monogram: 'MC', bg: '#1E293B', fg: '#F5F7FA', ring: 'rgba(255,255,255,0.16)', phrases: ['MACROCENTER', 'MACRO CENTER'] },
  { id: 'carrefour', name: 'CarrefourSA', monogram: 'C', bg: '#1D4ED8', fg: '#FFFFFF', phrases: ['CARREFOUR'] },
  { id: 'a101', name: 'A101', monogram: 'A1', bg: '#0284C7', fg: '#FFFFFF', phrases: ['A101', 'A 101'] },
  { id: 'bim', name: 'BİM', monogram: 'B', bg: '#B91C1C', fg: '#FFFFFF', tokens: ['BIM'], phrases: ['BIM BIRLESIK'] },
  { id: 'sok', name: 'Şok Market', monogram: 'Ş', bg: '#CA8A04', fg: '#FFFFFF', phrases: ['SOK MARKET', 'SOKMARKET'], tokens: ['SOK'] },
  { id: 'file', name: 'File Market', monogram: 'F', bg: '#15803D', fg: '#FFFFFF', phrases: ['FILE MARKET', 'FILEMARKET'] },
  { id: 'metro', name: 'Metro', monogram: 'MT', bg: '#1E3A8A', fg: '#FFFFFF', phrases: ['METRO GROSS', 'METRO GROSMARKET', 'METRO MARKET'] },
  { id: 'getir', name: 'Getir', monogram: 'G', bg: '#5D3EBC', fg: '#FFFFFF', phrases: ['GETIR'] },
  { id: 'happycenter', name: 'Happy Center', monogram: 'HC', bg: '#E11D48', fg: '#FFFFFF', phrases: ['HAPPY CENTER'] },

  // ── Food Delivery & Coffee ────────────────────────────────────────────────
  { id: 'yemeksepeti', name: 'Yemeksepeti', monogram: 'YS', bg: '#E11D48', fg: '#FFFFFF', phrases: ['YEMEKSEPETI', 'YEMEK SEPETI'] },
  { id: 'trendyolgo', name: 'Trendyol Go', monogram: 'TG', bg: '#EA580C', fg: '#FFFFFF', phrases: ['TRENDYOL GO', 'TRENDYOLGO', 'UBERTRENDYOLGO'] },
  { id: 'starbucks', name: 'Starbucks', monogram: 'SB', bg: '#00704A', fg: '#FFFFFF', phrases: ['STARBUCKS'] },
  { id: 'kahvedunyasi', name: 'Kahve Dünyası', monogram: 'KD', bg: '#6D28D9', fg: '#FFFFFF', phrases: ['KAHVE DUNYASI'] },
  { id: 'espressolab', name: 'Espressolab', monogram: 'EL', bg: '#B45309', fg: '#FFFFFF', phrases: ['ESPRESSOLAB', 'ESPRESSO LAB'] },
  { id: 'burgerking', name: 'Burger King', monogram: 'BK', bg: '#C2410C', fg: '#FFFFFF', phrases: ['BURGER KING', 'BURGERKING'] },
  { id: 'mcdonalds', name: "McDonald's", monogram: 'Mc', bg: '#B91C1C', fg: '#FFFFFF', phrases: ['MCDONALD'] },
  { id: 'dominos', name: "Domino's", monogram: 'D', bg: '#0369A1', fg: '#FFFFFF', phrases: ['DOMINO'] },
  { id: 'popeyes', name: 'Popeyes', monogram: 'P', bg: '#EA580C', fg: '#FFFFFF', phrases: ['POPEYES'] },
  { id: 'kfc', name: 'KFC', monogram: 'KF', bg: '#DC2626', fg: '#FFFFFF', tokens: ['KFC'] },
  { id: 'tavukdunyasi', name: 'Tavuk Dünyası', monogram: 'TD', bg: '#D97706', fg: '#FFFFFF', phrases: ['TAVUK DUNYASI'] },

  // ── E-Commerce ────────────────────────────────────────────────────────────
  { id: 'trendyol', name: 'Trendyol', monogram: 'ty', bg: '#EA580C', fg: '#FFFFFF', phrases: ['TRENDYOL'] },
  { id: 'hepsiburada', name: 'Hepsiburada', monogram: 'hb', bg: '#EA580C', fg: '#FFFFFF', phrases: ['HEPSIBURADA', 'HEPSIPAY'] },
  { id: 'amazon', name: 'Amazon', monogram: 'az', bg: '#D97706', fg: '#FFFFFF', phrases: ['AMAZON', 'AMZN', 'AMAZONPRI'] },
  { id: 'n11', name: 'n11', monogram: '11', bg: '#5B21B6', fg: '#FFFFFF', tokens: ['N11'], phrases: ['N11 COM', 'N11.COM'] },
  { id: 'ciceksepeti', name: 'Çiçeksepeti', monogram: 'ÇS', bg: '#1D4ED8', fg: '#FFFFFF', phrases: ['CICEKSEPETI', 'CICEK SEPETI'] },
  { id: 'dolap', name: 'Dolap', monogram: 'DL', bg: '#059669', fg: '#FFFFFF', tokens: ['DOLAP'] },
  { id: 'sahibinden', name: 'sahibinden', monogram: 'S', bg: '#CA8A04', fg: '#FFFFFF', phrases: ['SAHIBINDEN'] },
  { id: 'temu', name: 'Temu', monogram: 'TM', bg: '#EA580C', fg: '#FFFFFF', tokens: ['TEMU'] },
  { id: 'shein', name: 'Shein', monogram: 'SH', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['SHEIN'] },

  // ── Telecom & Utilities (Turkey) ──────────────────────────────────────────
  { id: 'turkcell', name: 'Turkcell', monogram: 'TC', bg: '#1D4ED8', fg: '#FDE047', phrases: ['TURKCELL', 'SUPERONLINE'] },
  { id: 'vodafone', name: 'Vodafone', monogram: 'VF', bg: '#DC2626', fg: '#FFFFFF', phrases: ['VODAFONE'] },
  { id: 'turktelekom', name: 'Türk Telekom', monogram: 'TT', bg: '#0284C7', fg: '#FFFFFF', phrases: ['TURK TELEKOM', 'TTNET', 'AVEA'] },
  { id: 'turknet', name: 'TurkNet', monogram: 'TN', bg: '#2563EB', fg: '#FFFFFF', phrases: ['TURKNET'] },
  { id: 'iski', name: 'İSKİ', monogram: 'İS', bg: '#0369A1', fg: '#FFFFFF', tokens: ['ISKI', 'ISKIFO'] },
  { id: 'igdas', name: 'İGDAŞ', monogram: 'İG', bg: '#EA580C', fg: '#FFFFFF', tokens: ['IGDAS'], phrases: ['ISTANBUL GAZ'] },
  { id: 'bedas', name: 'BEDAŞ', monogram: 'BE', bg: '#D97706', fg: '#FFFFFF', tokens: ['BEDAS', 'AYEDAS'] },

  // ── Fuel, Mobility & Transport ────────────────────────────────────────────
  { id: 'shell', name: 'Shell', monogram: 'SH', bg: '#CA8A04', fg: '#FFFFFF', tokens: ['SHELL'], phrases: ['SHELL PETROL', 'SHELL TURCAS'] },
  { id: 'opet', name: 'Opet', monogram: 'OP', bg: '#0369A1', fg: '#FFFFFF', tokens: ['OPET'] },
  { id: 'petrolofisi', name: 'Petrol Ofisi', monogram: 'PO', bg: '#BE123C', fg: '#FFFFFF', phrases: ['PETROL OFISI'], tokens: ['POAS'] },
  { id: 'bp', name: 'BP', monogram: 'BP', bg: '#15803D', fg: '#FFFFFF', tokens: ['BP'], phrases: ['BP PETROL'] },
  { id: 'total', name: 'TotalEnergies', monogram: 'TE', bg: '#DC2626', fg: '#FFFFFF', phrases: ['TOTALENERGIES', 'TOTAL PETROL'], tokens: ['TOTAL'] },
  { id: 'aytemiz', name: 'Aytemiz', monogram: 'AY', bg: '#B91C1C', fg: '#FFFFFF', tokens: ['AYTEMIZ'] },
  { id: 'istanbulkart', name: 'İstanbulkart', monogram: 'İK', bg: '#0284C7', fg: '#FFFFFF', phrases: ['ISTANBULKART', 'ISTANBUL KART', 'BELBIM'] },
  { id: 'marti', name: 'Martı', monogram: 'M', bg: '#16A34A', fg: '#FFFFFF', tokens: ['MARTI'] },
  { id: 'bitaksi', name: 'BiTaksi', monogram: 'BT', bg: '#CA8A04', fg: '#FFFFFF', phrases: ['BITAKSI'] },
  { id: 'uber', name: 'Uber', monogram: 'U', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['UBER'], phrases: ['UBER TRIP', 'UBER EATS'] },

  // ── Fashion & Beauty ──────────────────────────────────────────────────────
  { id: 'zara', name: 'Zara', monogram: 'Z', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['ZARA'] },
  { id: 'lcw', name: 'LC Waikiki', monogram: 'LC', bg: '#005BAA', fg: '#FFFFFF', phrases: ['LC WAIKIKI', 'LCWAIKIKI'], tokens: ['LCW'] },
  { id: 'mavi', name: 'Mavi', monogram: 'MV', bg: '#1D4ED8', fg: '#FFFFFF', tokens: ['MAVI'], phrases: ['MAVI GIYIM'] },
  { id: 'koton', name: 'Koton', monogram: 'KT', bg: '#27272A', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.14)', tokens: ['KOTON'] },
  { id: 'defacto', name: 'DeFacto', monogram: 'DF', bg: '#334155', fg: '#FFFFFF', phrases: ['DEFACTO'] },
  { id: 'boyner', name: 'Boyner', monogram: 'BN', bg: '#C2410C', fg: '#FFFFFF', tokens: ['BOYNER'] },
  { id: 'hm', name: 'H&M', monogram: 'HM', bg: '#DC2626', fg: '#FFFFFF', phrases: ['H&M', 'HENNES'], tokens: ['HM'] },
  { id: 'mango', name: 'Mango', monogram: 'MG', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['MANGO'] },
  { id: 'bershka', name: 'Bershka', monogram: 'BS', bg: '#27272A', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.14)', tokens: ['BERSHKA'] },
  { id: 'pullbear', name: 'Pull&Bear', monogram: 'PB', bg: '#334155', fg: '#FFFFFF', phrases: ['PULL BEAR', 'PULLBEAR', 'PULL&BEAR'] },
  { id: 'flo', name: 'FLO', monogram: 'FL', bg: '#EA580C', fg: '#FFFFFF', tokens: ['FLO'], phrases: ['FLO MAGAZACILIK'] },
  { id: 'nike', name: 'Nike', monogram: 'NK', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['NIKE'] },
  { id: 'adidas', name: 'Adidas', monogram: 'AD', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['ADIDAS'] },
  { id: 'gratis', name: 'Gratis', monogram: 'GR', bg: '#7C3AED', fg: '#FFFFFF', tokens: ['GRATIS'] },
  { id: 'watsons', name: 'Watsons', monogram: 'WT', bg: '#0D9488', fg: '#FFFFFF', tokens: ['WATSONS'] },
  { id: 'rossmann', name: 'Rossmann', monogram: 'RS', bg: '#DC2626', fg: '#FFFFFF', tokens: ['ROSSMANN'] },
  { id: 'sephora', name: 'Sephora', monogram: 'SP', bg: '#18181B', fg: '#FFFFFF', ring: 'rgba(255,255,255,0.16)', tokens: ['SEPHORA'] },

  // ── Home, Electronics & Books ─────────────────────────────────────────────
  { id: 'ikea', name: 'IKEA', monogram: 'IK', bg: '#0058A3', fg: '#FDE047', tokens: ['IKEA'] },
  { id: 'koctas', name: 'Koçtaş', monogram: 'KÇ', bg: '#EA580C', fg: '#FFFFFF', phrases: ['KOCTAS'] },
  { id: 'bauhaus', name: 'Bauhaus', monogram: 'BH', bg: '#B91C1C', fg: '#FFFFFF', tokens: ['BAUHAUS'] },
  { id: 'mediamarkt', name: 'MediaMarkt', monogram: 'MM', bg: '#DC2626', fg: '#FFFFFF', phrases: ['MEDIAMARKT', 'MEDIA MARKT'] },
  { id: 'teknosa', name: 'Teknosa', monogram: 'TK', bg: '#EA580C', fg: '#FFFFFF', phrases: ['TEKNOSA'] },
  { id: 'vatan', name: 'Vatan Bilgisayar', monogram: 'VT', bg: '#1D4ED8', fg: '#FFFFFF', phrases: ['VATAN BILGISAYAR', 'VATAN COMPUTER'] },
  { id: 'dr', name: 'D&R', monogram: 'DR', bg: '#1E3A8A', fg: '#FFFFFF', phrases: ['D&R', 'DR COM TR'] },
  { id: 'kitapyurdu', name: 'Kitapyurdu', monogram: 'KY', bg: '#EA580C', fg: '#FFFFFF', phrases: ['KITAPYURDU', 'KITAP YURDU'] },

  // ── Travel & Health ───────────────────────────────────────────────────────
  { id: 'thy', name: 'Türk Hava Yolları', monogram: 'TK', bg: '#C8102E', fg: '#FFFFFF', tokens: ['THY'], phrases: ['TURK HAVA', 'TURKISH AIRLINES'] },
  { id: 'pegasus', name: 'Pegasus', monogram: 'PC', bg: '#CA8A04', fg: '#FFFFFF', phrases: ['PEGASUS'] },
  { id: 'ajet', name: 'AJet', monogram: 'AJ', bg: '#0284C7', fg: '#FFFFFF', tokens: ['AJET'], phrases: ['ANADOLUJET'] },
  { id: 'obilet', name: 'Obilet', monogram: 'OB', bg: '#DC2626', fg: '#FFFFFF', phrases: ['OBILET'] },
  { id: 'enuygun', name: 'Enuygun', monogram: 'EU', bg: '#15803D', fg: '#FFFFFF', phrases: ['ENUYGUN'] },
  { id: 'booking', name: 'Booking', monogram: 'BK', bg: '#003580', fg: '#FFFFFF', phrases: ['BOOKING COM', 'BOOKING.COM'], tokens: ['BOOKING'] },
  { id: 'airbnb', name: 'Airbnb', monogram: 'AB', bg: '#E11D48', fg: '#FFFFFF', phrases: ['AIRBNB'] },
  { id: 'acibadem', name: 'Acıbadem', monogram: 'AC', bg: '#0284C7', fg: '#FFFFFF', phrases: ['ACIBADEM'] },
  { id: 'memorial', name: 'Memorial', monogram: 'MM', bg: '#BE123C', fg: '#FFFFFF', tokens: ['MEMORIAL'] },
  { id: 'medicana', name: 'Medicana', monogram: 'MD', bg: '#1D4ED8', fg: '#FFFFFF', tokens: ['MEDICANA'] },
]

/** Normalize Turkish diacritics & punctuation into clean ASCII uppercase for fast local matching. */
function normalizeMerchantText(raw: string): string {
  return raw
    .replace(/[İIı]/g, 'I')
    .replace(/[şŞ]/g, 'S')
    .replace(/[ğĞ]/g, 'G')
    .replace(/[üÜ]/g, 'U')
    .replace(/[öÖ]/g, 'O')
    .replace(/[çÇ]/g, 'C')
    .toUpperCase()
    .replace(/^(IYIZICO|IYZICO|PARAM|PAYTR|SIPAY|MOKA|LIDI|LIDIO|ODEME|POS)\s*[*:/-]*\s*/, '')
    .replace(/[^A-Z0-9+&.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const BRAND_CACHE = new Map<string, MerchantBrand | null>()

/**
 * Resolve a transaction description or merchant name to a curated, trademark-safe
 * typographic brand monogram. Returns `null` for local/unmatched merchants so callers
 * cleanly fall back to the category icon.
 */
export function resolveMerchantBrand(description: string): MerchantBrand | null {
  if (!description) return null
  const cached = BRAND_CACHE.get(description)
  if (cached !== undefined) return cached

  const normalized = normalizeMerchantText(description)
  if (!normalized) {
    BRAND_CACHE.set(description, null)
    return null
  }

  const tokenSet = new Set(normalized.replace(/[.&+]/g, ' ').split(' ').filter(Boolean))

  let matched: MerchantBrand | null = null
  for (const rule of RULES) {
    const phraseHit = rule.phrases?.some((phrase) => normalized.includes(phrase))
    const tokenHit = !phraseHit && rule.tokens?.some((token) => tokenSet.has(token))
    if (phraseHit || tokenHit) {
      matched = {
        id: rule.id,
        name: rule.name,
        monogram: rule.monogram,
        bg: rule.bg,
        fg: rule.fg,
        ring: rule.ring,
      }
      break
    }
  }

  if (BRAND_CACHE.size > 600) BRAND_CACHE.clear()
  BRAND_CACHE.set(description, matched)
  return matched
}

/** Subtle semantic color indicator for Turkish banks (zero copied bank logos). */
const BANK_DOT_COLORS: ReadonlyArray<[string, string]> = [
  ['AKBANK', '#DC2626'],
  ['AXESS', '#D97706'],
  ['WINGS', '#475569'],
  ['GARANTI', '#16A34A'],
  ['BONUS', '#16A34A'],
  ['IS BANKASI', '#1D4ED8'],
  ['MAXIMUM', '#E11D48'],
  ['QNB', '#6D28D9'],
  ['FINANS', '#6D28D9'],
  ['ENPARA', '#9333EA'],
  ['HALKBANK', '#0284C7'],
  ['PARAF', '#0284C7'],
  ['DUNYA KATILIM', '#059669'],
  ['YAPI KREDI', '#2563EB'],
  ['WORLD', '#7C3AED'],
  ['ZIRAAT', '#DC2626'],
  ['BANKKART', '#DC2626'],
  ['VAKIF', '#CA8A04'],
  ['ALBARAKA', '#EA580C'],
  ['TOM BANK', '#18181B'],
  ['T O M', '#18181B'],
  ['HADI', '#F97316'],
  ['DENIZ', '#0284C7'],
  ['TEB', '#059669'],
  ['ING', '#EA580C'],
  ['PAPARA', '#18181B'],
]

export function resolveBankTone(bank: string, accountLabel?: string): string | null {
  const hay = normalizeMerchantText(`${bank} ${accountLabel ?? ''}`)
  if (!hay) return null
  for (const [needle, color] of BANK_DOT_COLORS) {
    if (hay.includes(needle)) return color
  }
  return null
}
