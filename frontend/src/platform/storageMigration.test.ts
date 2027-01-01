import { describe, expect, it } from 'vitest'
import { migrateLegacyStorageKeys } from './storageMigration'

function makeStore(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial))
  return {
    get length() { return map.size },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => Array.from(map.keys())[i] ?? null,
    removeItem: (k) => { map.delete(k) },
    setItem: (k, v) => { map.set(k, v) },
  }
}

describe('legacy mizan:* -> neta:* storage migration', () => {
  it('migrates colon and dot keys while preserving existing neta:* values and untouched sync keys', () => {
    const local = makeStore({
      'mizan:crashlytics-enabled': '1',
      'mizan:asset-rates.v2': '{"schema":2}',
      'mizan.update-policy.v1': '{"schema":1}',
      'mizan:firestore-cache-owner': 'uid-old',
      'neta:firestore-cache-owner': 'uid-new',
      'mizan:bucket-revs:uid-1': '{"rev":3}',
    })
    const session = makeStore({
      'mizan:release-entry-version': '3.1.0',
    })

    const moved = migrateLegacyStorageKeys(local, session)
    expect(moved).toBe(4)

    expect(local.getItem('neta:crashlytics-enabled')).toBe('1')
    expect(local.getItem('mizan:crashlytics-enabled')).toBeNull()
    expect(local.getItem('neta:asset-rates.v2')).toBe('{"schema":2}')
    expect(local.getItem('neta.update-policy.v1')).toBe('{"schema":1}')
    // Does not overwrite an already-present neta:* key
    expect(local.getItem('neta:firestore-cache-owner')).toBe('uid-new')
    expect(local.getItem('mizan:firestore-cache-owner')).toBeNull()
    // Preserves sync/ core keys untouched
    expect(local.getItem('mizan:bucket-revs:uid-1')).toBe('{"rev":3}')
    // Migrates sessionStorage too
    expect(session.getItem('neta:release-entry-version')).toBe('3.1.0')
    expect(session.getItem('mizan:release-entry-version')).toBeNull()
  })
})
