import { cloudAvailable } from '../firebase/available'
import {
  getLiveParserRules,
  parseLiveParserRules,
  setLiveParserRules,
  type LiveParserRules,
} from '../ingest/parserRules'
import { subscribeRemoteConfig } from './remoteConfig'

const CACHE_KEY = 'neta:live-parser-rules:v1'
let hydrated = false
let inFlightVersion: number | null = null

export function hydrateCachedParserRules(): LiveParserRules {
  if (hydrated) return getLiveParserRules()
  hydrated = true
  try {
    const raw = globalThis.localStorage?.getItem(CACHE_KEY)
    if (!raw) return getLiveParserRules()
    const parsed = parseLiveParserRules(JSON.parse(raw))
    if (parsed.version > getLiveParserRules().version) {
      setLiveParserRules(parsed)
    }
  } catch {
    // Ignore malformed or restricted storage.
  }
  return getLiveParserRules()
}

export async function syncLiveParserRulesIfNeeded(targetVersion: number): Promise<LiveParserRules> {
  hydrateCachedParserRules()
  const current = getLiveParserRules()
  if (!cloudAvailable || targetVersion <= 0 || targetVersion <= current.version) {
    return current
  }
  if (inFlightVersion === targetVersion) return current
  inFlightVersion = targetVersion
  try {
    const [{ doc, getDoc }, { getFirebaseDb }] = await Promise.all([
      import('firebase/firestore'),
      import('../firebase/db'),
    ])
    const snap = await getDoc(doc(getFirebaseDb(), 'appConfig', 'parserRules'))
    if (!snap.exists()) return getLiveParserRules()
    const raw = snap.data()
    const next = parseLiveParserRules(raw)
    if (next.version > getLiveParserRules().version) {
      setLiveParserRules(next)
      try {
        globalThis.localStorage?.setItem(CACHE_KEY, JSON.stringify(raw))
      } catch {
        // Ignore storage quota errors.
      }
    }
    return getLiveParserRules()
  } catch {
    return getLiveParserRules()
  } finally {
    if (inFlightVersion === targetVersion) inFlightVersion = null
  }
}

/** Subscribes to Remote Config `parser_rules_version` and fetches Firestore rules only when bumped. */
export function initLiveParserRulesSync(): () => void {
  hydrateCachedParserRules()
  return subscribeRemoteConfig((snapshot) => {
    const remoteVersion = snapshot.ops.flags.parserRulesVersion
    if (remoteVersion > getLiveParserRules().version) {
      void syncLiveParserRulesIfNeeded(remoteVersion)
    }
  })
}
