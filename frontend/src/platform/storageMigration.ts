const PRESERVED_CORE_PREFIXES = ['mizan:bucket-revs:', 'mizan:dev-memory-cloud:']

function targetKeyFor(legacyKey: string): string | null {
  if (PRESERVED_CORE_PREFIXES.some((prefix) => legacyKey.startsWith(prefix))) return null
  if (legacyKey.startsWith('mizan:')) return `neta:${legacyKey.slice('mizan:'.length)}`
  if (legacyKey.startsWith('mizan.')) return `neta.${legacyKey.slice('mizan.'.length)}`
  return null
}

function migrateStore(store: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'> | undefined): number {
  if (!store) return 0
  let moved = 0
  try {
    const keys: string[] = []
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i)
      if (k) keys.push(k)
    }
    for (const legacyKey of keys) {
      const nextKey = targetKeyFor(legacyKey)
      if (!nextKey) continue
      const existingNext = store.getItem(nextKey)
      if (existingNext === null) {
        const value = store.getItem(legacyKey)
        if (value !== null) {
          store.setItem(nextKey, value)
          moved++
        }
      }
      store.removeItem(legacyKey)
    }
  } catch {
    // Restricted storage mode: leave storage untouched and fail silently.
  }
  return moved
}

/**
 * One-time backward-compatible migration moving legacy `mizan:*` and `mizan.*`
 * device storage keys to `neta:*` / `neta.*` so existing installations keep
 * Crashlytics consent, cached ECB rates, update cache, and release entry state.
 */
export function migrateLegacyStorageKeys(
  local: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'> | undefined =
    typeof localStorage !== 'undefined' ? localStorage : undefined,
  session: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'> | undefined =
    typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
): number {
  return migrateStore(local) + migrateStore(session)
}
