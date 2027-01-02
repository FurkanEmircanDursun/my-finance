#!/usr/bin/env node
/**
 * Neta Local Admin CLI — Privacy-First Parser Ops
 *
 * Commands:
 *   node scripts/parser-ops.mjs pull
 *     Downloads all pending PII-masked `structure.json` reports from Firebase
 *     Storage & open `pendingParserRequests` from Firestore into gitignored
 *     `tmp/parser-reports/` so you can feed them to AI and update `parser-rules.json`.
 *
 *   node scripts/parser-ops.mjs validate [parser-rules.json]
 *     Validates schema, version, and regex safety (ReDoS guard) locally.
 *
 *   node scripts/parser-ops.mjs publish [parser-rules.json] [--resolve-bank <bank>] [--resolve-all]
 *     Publishes `parser-rules.json` to Firestore (`appConfig/parserRules`),
 *     bumps Firebase Remote Config `parser_rules_version`, and marks matching
 *     `pendingParserRequests` as `status: "resolved"` (automatically firing
 *     zero-PII FCM push notifications via `notifyParserFixReady`).
 *
 * Authentication: uses Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS
 * or `gcloud auth application-default login`) targeting project `my-finance-webapp-fd`.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'my-finance-webapp-fd'
const BUCKET_NAME = process.env.FIREBASE_STORAGE_BUCKET || `${PROJECT_ID}.firebasestorage.app`
const DEFAULT_RULES_PATH = resolve(process.cwd(), 'parser-rules.json')
const REPORTS_DIR = resolve(process.cwd(), 'tmp/parser-reports')

const UNSAFE_QUANTIFIER_RE = /\([^)]*[+*][^)]*\)[+*?]|\(\?[<!=]/

function validateRulesObject(raw) {
  const errors = []
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return ['Root must be a JSON object']
  }
  if (!Number.isSafeInteger(raw.version) || raw.version < 0) {
    errors.push('`version` must be a non-negative integer')
  }
  const checkRegexList = (name, list) => {
    if (list === undefined) return
    if (!Array.isArray(list)) { errors.push(`\`${name}\` must be an array`); return }
    if (list.length > 24) errors.push(`\`${name}\` exceeds max 24 entries`)
    for (const [i, item] of list.entries()) {
      if (typeof item !== 'string' || !item.trim() || item.length > 200) {
        errors.push(`\`${name}[${i}]\` must be a non-empty string <= 200 chars`)
        continue
      }
      if (UNSAFE_QUANTIFIER_RE.test(item)) {
        errors.push(`\`${name}[${i}]\` rejected for unsafe quantifier/lookbehind: ${item}`)
        continue
      }
      try { new RegExp(item, 'i') } catch (e) { errors.push(`\`${name}[${i}]\` invalid regex: ${e.message}`) }
    }
  }
  checkRegexList('extraPaymentPatterns', raw.extraPaymentPatterns)
  checkRegexList('extraRewardOnlyPatterns', raw.extraRewardOnlyPatterns)
  checkRegexList('extraIgnoreLinePatterns', raw.extraIgnoreLinePatterns)

  if (raw.ebcdicByteOverrides !== undefined) {
    if (!raw.ebcdicByteOverrides || typeof raw.ebcdicByteOverrides !== 'object' || Array.isArray(raw.ebcdicByteOverrides)) {
      errors.push('`ebcdicByteOverrides` must be an object map')
    } else {
      for (const [k, v] of Object.entries(raw.ebcdicByteOverrides)) {
        const code = /^0x[0-9a-f]{2}$/i.test(k) ? Number.parseInt(k, 16) : Number.parseInt(k, 10)
        if (!Number.isInteger(code) || code < 0x40 || code > 0xff) {
          errors.push(`Invalid EBCDIC byte key: ${k}`)
        }
        if (typeof v !== 'string' || v.length !== 1) {
          errors.push(`EBCDIC override for ${k} must be a single character`)
        }
      }
    }
  }

  if (raw.templateAdapters !== undefined) {
    if (!Array.isArray(raw.templateAdapters)) {
      errors.push('`templateAdapters` must be an array')
    } else if (raw.templateAdapters.length > 12) {
      errors.push('`templateAdapters` exceeds max 12 templates')
    } else {
      const ids = new Set()
      for (const [i, tpl] of raw.templateAdapters.entries()) {
        if (!tpl || typeof tpl !== 'object') { errors.push(`templateAdapters[${i}] must be an object`); continue }
        if (typeof tpl.id !== 'string' || !/^[a-z0-9_-]{2,32}$/.test(tpl.id)) errors.push(`templateAdapters[${i}].id invalid`)
        else if (ids.has(tpl.id)) errors.push(`Duplicate templateAdapters id: ${tpl.id}`)
        else ids.add(tpl.id)
        if (typeof tpl.bank !== 'string' || !tpl.bank.trim()) errors.push(`templateAdapters[${i}].bank required`)
        if (tpl.numberFormat !== 'tr' && tpl.numberFormat !== 'en') errors.push(`templateAdapters[${i}].numberFormat must be 'tr' or 'en'`)
        if (!['trailing-minus', 'trailing-plus', 'leading-minus', 'leading-plus', 'paren-minus'].includes(tpl.creditSign)) {
          errors.push(`templateAdapters[${i}].creditSign invalid`)
        }
        if (!Array.isArray(tpl.detectPatterns) || !tpl.detectPatterns.length) {
          errors.push(`templateAdapters[${i}].detectPatterns must be a non-empty array`)
        } else {
          checkRegexList(`templateAdapters[${i}].detectPatterns`, tpl.detectPatterns)
        }
        checkRegexList(`templateAdapters[${i}].ignoreLinePatterns`, tpl.ignoreLinePatterns)
        checkRegexList(`templateAdapters[${i}].paymentPatterns`, tpl.paymentPatterns)
      }
    }
  }
  return errors
}

async function initAdmin() {
  const { initializeApp, applicationDefault } = await import('../functions/node_modules/firebase-admin/app/index.js')
  const { getFirestore } = await import('../functions/node_modules/firebase-admin/firestore/index.js')
  const { getStorage } = await import('../functions/node_modules/firebase-admin/storage/index.js')
  const { getRemoteConfig } = await import('../functions/node_modules/firebase-admin/remote-config/index.js')
  const app = initializeApp({
    credential: applicationDefault(),
    projectId: PROJECT_ID,
    storageBucket: BUCKET_NAME,
  })
  return { db: getFirestore(app), storage: getStorage(app), remoteConfig: getRemoteConfig(app) }
}

async function cmdPull() {
  const { db, storage } = await initAdmin()
  mkdirSync(REPORTS_DIR, { recursive: true })

  const snap = await db.collectionGroup('pendingParserRequests').where('status', '==', 'pending').limit(200).get()
  const bucket = storage.bucket()
  const index = []

  for (const docSnap of snap.docs) {
    const parts = docSnap.ref.path.split('/')
    const uid = parts[1]
    const reportId = parts[3]
    const data = docSnap.data()
    const storagePath = `users/${uid}/failed-statements/${reportId}/structure.json`
    let structure = null
    try {
      const [buf] = await bucket.file(storagePath).download()
      structure = JSON.parse(buf.toString('utf8'))
    } catch {
      // Structure object may not exist or already expired.
    }
    const shortId = reportId.slice(0, 12)
    const outFile = resolve(REPORTS_DIR, `${data.bankHint || 'unknown'}-${shortId}.json`)
    writeFileSync(outFile, JSON.stringify({
      requestPath: docSnap.ref.path,
      reportId,
      bankHint: data.bankHint,
      reason: data.reason,
      rulesVersion: data.rulesVersion,
      structure,
    }, null, 2))
    index.push({ file: outFile, bankHint: data.bankHint, reason: data.reason, reportId })
  }

  writeFileSync(resolve(REPORTS_DIR, '_index.json'), JSON.stringify(index, null, 2))
  console.log(`Pulled ${index.length} pending masked parser report(s) into ${REPORTS_DIR}`)
  for (const item of index) {
    console.log(`  - [${item.bankHint}] ${item.reason} -> ${item.file}`)
  }
}

async function cmdPublish(rulesPath, args) {
  const raw = JSON.parse(readFileSync(rulesPath, 'utf8'))
  const errors = validateRulesObject(raw)
  if (errors.length) {
    console.error('Validation failed:\n  - ' + errors.join('\n  - '))
    process.exit(1)
  }
  if (raw.version < 1) {
    console.error('Set `version` >= 1 in parser-rules.json before publishing.')
    process.exit(1)
  }

  const resolveAll = args.includes('--resolve-all')
  const bankIdx = args.indexOf('--resolve-bank')
  const resolveBank = bankIdx >= 0 ? args[bankIdx + 1] : null

  const { db, remoteConfig } = await initAdmin()
  raw.updatedAt = new Date().toISOString()

  await db.doc('appConfig/parserRules').set(raw)
  console.log(`Published appConfig/parserRules (version ${raw.version}) to Firestore.`)

  const template = await remoteConfig.getTemplate()
  template.parameters.parser_rules_version = {
    ...(template.parameters.parser_rules_version ?? {}),
    valueType: 'NUMBER',
    defaultValue: { value: String(raw.version) },
  }
  await remoteConfig.publishTemplate(template)
  console.log(`Updated Firebase Remote Config parser_rules_version = ${raw.version}.`)

  if (resolveAll || resolveBank) {
    let query = db.collectionGroup('pendingParserRequests').where('status', '==', 'pending')
    if (resolveBank) query = query.where('bankHint', '==', resolveBank)
    const snap = await query.limit(500).get()
    let resolvedCount = 0
    for (const docSnap of snap.docs) {
      await docSnap.ref.update({ status: 'resolved', resolvedByVersion: raw.version, resolvedAt: new Date().toISOString() })
      resolvedCount++
    }
    console.log(`Marked ${resolvedCount} pendingParserRequests as resolved (FCM notifications triggered via notifyParserFixReady).`)
  }
}

const [, , cmd, ...rest] = process.argv
if (cmd === 'validate') {
  const path = rest[0] ? resolve(rest[0]) : DEFAULT_RULES_PATH
  const raw = JSON.parse(readFileSync(path, 'utf8'))
  const errors = validateRulesObject(raw)
  if (errors.length) {
    console.error('Validation failed:\n  - ' + errors.join('\n  - '))
    process.exit(1)
  }
  console.log(`OK: ${path} (version=${raw.version}, templates=${raw.templateAdapters?.length ?? 0})`)
} else if (cmd === 'pull') {
  await cmdPull()
} else if (cmd === 'publish') {
  const path = rest[0] && !rest[0].startsWith('--') ? resolve(rest[0]) : DEFAULT_RULES_PATH
  await cmdPublish(path, rest)
} else {
  console.log('Usage:\n  node scripts/parser-ops.mjs pull\n  node scripts/parser-ops.mjs validate [parser-rules.json]\n  node scripts/parser-ops.mjs publish [parser-rules.json] [--resolve-bank <Bank> | --resolve-all]')
}
