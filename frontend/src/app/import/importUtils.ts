import type { ImportErrorCode, ImportOutcome } from '../../domain/types'

export const ACCEPT = {
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
  'text/csv': ['.csv'],
}

export const SUPPORTED_BANKS = [
  'Akbank Axess / Wings',
  'Garanti BBVA Bonus',
  'İş Bankası Maximum',
  'VakıfBank World',
  'Halkbank Paraf',
  'QNB',
  'Enpara',
  'Albaraka Türk',
  'Dünya Katılım Paraf',
  'TOM Bank / Hadi',
  'Genel CSV / TXT',
] as const

export type OnFinished = (outcomes: ImportOutcome[], cardId: string, files: readonly File[]) => void

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function errorMeta(code: ImportErrorCode | undefined, error?: string): {
  label: string
  isOwnership: boolean
} {
  if (code === 'different_holder' || (error && /adına kayıtlı/i.test(error))) {
    return { label: 'Farklı kart sahibi', isOwnership: true }
  }
  if (code === 'unsupported_bank') return { label: 'Desteklenmeyen banka', isOwnership: false }
  if (code === 'reconciliation') return { label: 'Toplam uyuşmazlığı', isOwnership: false }
  if (code === 'unreadable') return { label: 'Okunamayan dosya', isOwnership: false }
  if (code === 'duplicate_cycle') return { label: 'Dönem zaten kayıtlı', isOwnership: false }
  return { label: 'Aktarılamadı', isOwnership: false }
}
