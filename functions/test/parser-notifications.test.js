import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parserFixDeliveryId,
  parserFixMessageFor,
  shouldNotifyParserFix,
} from '../src/parser-notifications.js'
import { isExpiredFailedStatementObject } from '../src/reminder-plan.js'

test('notifies only on pending -> resolved transition', () => {
  assert.equal(shouldNotifyParserFix({ status: 'pending' }, { status: 'resolved' }), true)
  assert.equal(shouldNotifyParserFix({ status: 'pending' }, { status: 'pending' }), false)
  assert.equal(shouldNotifyParserFix({ status: 'resolved' }, { status: 'resolved' }), false)
  assert.equal(shouldNotifyParserFix(null, { status: 'resolved' }), false)
})

test('parser-ready push message contains zero PII or bank details and uses private visibility', () => {
  const id = parserFixDeliveryId('users/u1/pushDevices/d1', 'a'.repeat(64))
  const msg = parserFixMessageFor('token-12345678901234567890', 'a'.repeat(64), id, 'u1')
  assert.equal(msg.notification.title, 'Ekstre okuma desteği güncellendi')
  assert.doesNotMatch(msg.notification.body, /Akbank|Garanti|TL|₺|\d/)
  assert.equal(msg.data.type, 'parser_fix_ready')
  assert.equal(msg.android.notification.visibility, 'private')
})

test('30-day failed-statement retention sweep also covers structure.json', () => {
  const now = Date.parse('2027-02-05T00:00:00Z')
  const old = '2027-01-01T00:00:00Z'
  assert.equal(
    isExpiredFailedStatementObject(`users/u1/failed-statements/${'b'.repeat(64)}/structure.json`, old, now),
    true,
  )
})
