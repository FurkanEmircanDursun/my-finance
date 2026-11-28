import { useEffect, useState } from 'react'
import { Cloud, BarChart3, FileText, ShieldAlert } from 'lucide-react'
import { defaultReminders } from '../domain/reminders'
import { analyticsConsent, analyticsError, ANALYTICS_UPDATED, setAnalyticsConsent } from '../platform/analytics'
import { crashlyticsEnabled, CRASHLYTICS_UPDATED, setCrashlyticsEnabled } from '../platform/crashlytics'
import { disconnectCloudPush, getPushStatus, PUSH_UPDATED, requestCloudPush } from '../platform/push'
import { useStore } from '../store/AppStore'
import { Button } from '../ui/primitives'
import { storageAvailable } from '../firebase/available'
import { firebaseErrorMessage } from '../firebase/errors'
import {
  FAILED_STATEMENT_PREF_UPDATED,
  failedStatementUploadEnabled,
  setFailedStatementUploadEnabled,
} from '../firebase/failedStatements'

/** Account delivery settings and this session's optional measurement controls. */
export function CloudServicesSettings() {
  const { state, authUser, sync, cloudAvailable, dispatch } = useStore()
  const preferences = state.settings.reminders ?? defaultReminders
  const [consent, setConsent] = useState(analyticsConsent)
  const [crashlytics, setCrashlytics] = useState(crashlyticsEnabled)
  const [failedUpload, setFailedUpload] = useState(failedStatementUploadEnabled)
  const [status, setStatus] = useState(getPushStatus)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    const refresh = () => {
      setConsent(analyticsConsent())
      setCrashlytics(crashlyticsEnabled())
      setFailedUpload(failedStatementUploadEnabled())
      setStatus(getPushStatus())
    }
    window.addEventListener(PUSH_UPDATED, refresh)
    window.addEventListener(ANALYTICS_UPDATED, refresh)
    window.addEventListener(CRASHLYTICS_UPDATED, refresh)
    window.addEventListener(FAILED_STATEMENT_PREF_UPDATED, refresh)
    return () => {
      window.removeEventListener(PUSH_UPDATED, refresh)
      window.removeEventListener(ANALYTICS_UPDATED, refresh)
      window.removeEventListener(CRASHLYTICS_UPDATED, refresh)
      window.removeEventListener(FAILED_STATEMENT_PREF_UPDATED, refresh)
    }
  }, [])
  const togglePush = async () => {
    setBusy(true); setError(''); setMessage('')
    try {
      if (preferences.cloudPush) {
        dispatch({ type: 'setSettings', settings: { reminders: { ...preferences, cloudPush: false } } })
        await disconnectCloudPush()
        setMessage('Cihaz hatırlatmaları kullanılacak.')
      }
      else if (authUser && !authUser.isAnonymous) {
        await requestCloudPush(authUser.uid, preferences,
          sync.lastSyncedAt !== null && sync.pending === 0 && sync.status !== 'decision' && sync.status !== 'error')
        dispatch({ type: 'setSettings', settings: { reminders: { ...preferences, cloudPush: true } } })
        setMessage('Bulut bildirimleri bağlandı. Saatler Türkiye saatine göre planlanır.')
      }
    } catch (cause) { setError(firebaseErrorMessage(cause, 'notification')) }
    finally { setBusy(false); setStatus(getPushStatus()) }
  }
  return <div className="space-y-6">
    <div className="flex items-start gap-3">
      <Cloud size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h3 className="text-body font-semibold text-ink">Bulut bildirimleri</h3>
        <p className="mt-1 text-label leading-relaxed text-muted">
          {!status.supported ? 'Bulut teslimi Android’de kullanılabilir. iOS’ta bildirimleri cihaz planlar.'
            : !status.backendReady ? 'Cihaz hatırlatmaları kullanılabilir. Buluttan otomatik gönderim henüz etkin değil.'
              : status.active ? 'Firebase bağlantısı açık. Cihaz hatırlatmaları çift bildirim oluşmaması için beklemede.'
                : 'Ekstre ve kayıt günlerinde Firebase üzerinden hatırlatma al. İnternet gerekir.'}
        </p>
        {status.supported && status.backendReady && (
          <div className="mt-3">
            {authUser && !authUser.isAnonymous ? <Button disabled={busy} onClick={() => { void togglePush() }}>
              {busy ? 'Bağlanıyor…' : preferences.cloudPush ? 'Cihaz hatırlatmalarını kullan' : 'Bulut bildirimlerini aç'}
            </Button> : <p className="text-label text-muted">Önce hesabınla giriş yap.</p>}
          </div>
        )}
        {(status.error || error) && <p className="mt-2 text-label text-negative" role="alert">{error || status.error}</p>}
        {message && <p className="mt-2 text-label text-positive" role="status">{message}</p>}
      </div>
    </div>
    <div className="flex items-start gap-3">
      <ShieldAlert size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <span className="text-body font-semibold text-ink">Çökme raporları (Crashlytics)</span>
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--accent)]" checked={crashlytics}
            disabled={!cloudAvailable} aria-describedby="crashlytics-privacy"
            onChange={(event) => { void setCrashlyticsEnabled(event.target.checked) }} />
        </label>
        <p id="crashlytics-privacy" className="mt-1 text-label leading-relaxed text-muted">
          İsteğe bağlı ve varsayılan olarak kapalıdır (Açık Rıza). Açtığında beklenmeyen uygulama çökmeleri ve
          teknik hata izleri Firebase Crashlytics’e iletilir. Finansal tutar, kart numarası, ekstre içeriği veya
          e-posta adresi gönderilmez; dilediğinde kapatabilirsin.
        </p>
      </div>
    </div>
    <div className="flex items-start gap-3">
      <FileText size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <span className="text-body font-semibold text-ink">Okunamayan ekstre hata paylaşımı</span>
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--accent)]" checked={failedUpload}
            disabled={!storageAvailable} aria-describedby="failed-statement-privacy"
            onChange={(event) => { setFailedStatementUploadEnabled(event.target.checked) }} />
        </label>
        <p id="failed-statement-privacy" className="mt-1 text-label leading-relaxed text-muted">
          Varsayılan olarak kapalıdır (Açık Rıza). Açtığında yalnızca okunamayan veya desteklenmeyen banka
          ekstreleri biçim desteği geliştirmek için hesabına özel, dışarıdan okunamayan korumalı alanda saklanır.
          30 gün içinde otomatik silinir; kapalı bıraksan bile hata ekranından tek dosya için izin verebilirsin.
        </p>
      </div>
    </div>
    <div className="flex items-start gap-3">
      <BarChart3 size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
          <span className="text-body font-semibold text-ink">Uygulamayı geliştirmeye yardımcı ol</span>
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--accent)]" checked={consent}
            disabled={!cloudAvailable} aria-describedby="analytics-privacy"
            onChange={(event) => { void setAnalyticsConsent(event.target.checked) }} />
        </label>
        <p id="analytics-privacy" className="mt-1 text-label leading-relaxed text-muted">
          İsteğe bağlı kullanım ölçümü. Açılan ekranlar ve tamamlanan işlemler sayılır.
          Tutar, kart bilgisi, ekstre içeriği ve e-posta gönderilmez. İzin oturum bitince sıfırlanır.
        </p>
        {analyticsError() && <p className="mt-2 text-label text-negative" role="alert">{analyticsError()}</p>}
      </div>
    </div>
  </div>
}
