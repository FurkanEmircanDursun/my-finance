import { createHash } from 'node:crypto'
import { CHANNEL } from './reminder-plan.js'

/**
 * Pure helpers for notifying a user via FCM when a pending parser support
 * request transitions from `pending` -> `resolved`.
 *
 * Lock-screen privacy invariant: notification title and body NEVER contain bank
 * names, card labels, filenames, or financial amounts.
 */

export function shouldNotifyParserFix(beforeData, afterData) {
  if (!beforeData || !afterData) return false
  return beforeData.status === 'pending' && afterData.status === 'resolved'
}

export function parserFixDeliveryId(devicePath, reportId) {
  return createHash('sha256').update(`parser-fix:${devicePath}:${reportId}`).digest('hex')
}

export function parserFixMessageFor(token, reportId, deliveryId, uid) {
  return {
    token,
    notification: {
      title: 'Ekstre okuma desteği güncellendi',
      body: 'Bekleyen ekstren artık otomatik okunabilir. Neta’yı açıp kontrol edebilirsin.',
    },
    data: {
      type: 'parser_fix_ready',
      reportId: String(reportId),
      deliveryId: String(deliveryId),
      ...(uid ? { uid: String(uid) } : {}),
    },
    android: {
      priority: 'high',
      ttl: 24 * 60 * 60 * 1000,
      restrictedPackageName: 'com.faraday.followfinance',
      notification: {
        channelId: CHANNEL,
        icon: 'ic_stat_finance',
        color: '#185C47',
        tag: deliveryId,
        visibility: 'private',
      },
    },
  }
}
