import { MoneySetting, settingAmount, settingAmountText } from '../ui/MoneySetting'
import { useId, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ChevronDown,
  Compass,
  CreditCard,
  Database,
  FileText,
  History,
  Lock,
  LockOpen,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Target,
  Wallet,
} from 'lucide-react'
import { clsx } from 'clsx'
import { Badge, Button, Field, TextInput } from '../ui/primitives'
import { ConfirmDialog } from '../ui/Modal'
import { useFeedback } from '../ui/Feedback'
import { money, count } from '../core/money'
import { todayKey, monthOf, monthLabel, monthDiff } from '../core/date'
import { hashPin, randomSalt, verifyPin, PIN_LENGTH } from '../core/pin'
import type { SavingsGoal } from '../domain/types'
import { useStore } from '../store/AppStore'
import { useSheets } from './sheets'
import { NotificationSettings } from './NotificationSettings'
import { AccountPanel } from './AccountPanel'
import { DiagnosticsSettings } from './DiagnosticsSettings'
import { CloudServicesSettings } from './CloudServicesSettings'
import { hapticTap } from '../platform/haptics'
import { isSafeLocalOcrEndpoint } from '../ingest/extract'
import { useBilling } from '../billing/BillingContext'
import { getManageSubscriptionUrl } from '../billing/revenuecat'
import { PrivacyPolicyLink } from './legalLinks'
import './settings.css'

export function SettingsPage({ onClose, onShowOnboarding }: {
  onClose: () => void
  onShowOnboarding: () => void
}) {
  const { state, dispatch, historyReady } = useStore()
  const { openArchive, openAccount, openPaywall } = useSheets()
  const billing = useBilling()
  const feedback = useFeedback()
  const [confirmResetRules, setConfirmResetRules] = useState(false)

  const { profile, settings, transactions, statements, rules } = state

  const setTheme = (theme: 'system' | 'light' | 'dark') => {
    hapticTap()
    dispatch({ type: 'setSettings', settings: { theme } })
  }

  return (
    <div className="settings-page">
      <header className="page-heading">
        <button
          type="button"
          className="page-back"
          onClick={onClose}
          aria-label="Önceki sayfaya dön"
        >
          <ArrowLeft size={19} aria-hidden="true" />
        </button>
        <div>
          <h1 className="max-md:sr-only">Ayarlar</h1>
          <p className="max-md:hidden">Hesabını, finans planını ve uygulama tercihlerini yönet.</p>
        </div>
      </header>

      <div className="settings-layout">
        <div className="settings-area-account">
          <AccountPanel onOpen={openAccount} />
        </div>

        <Block
          className="settings-area-appearance"
          icon={<Palette size={17} />}
          title="Görünüm"
        >
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tema">
            {(
              [
                { value: 'system', label: 'Sistem', icon: Monitor },
                { value: 'light', label: 'Açık', icon: Sun },
                { value: 'dark', label: 'Koyu', icon: Moon },
              ] as const
            ).map(({ value, label, icon: Icon }) => {
              const active = settings.theme === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(value)}
                  className={clsx(
                    'settings-theme-option',
                    active
                      ? 'border-accent-border bg-accent-soft text-accent-text'
                      : 'border-line bg-sunken text-muted hover:border-line-strong hover:text-ink',
                  )}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span className="text-label font-medium">{label}</span>
                </button>
              )
            })}
          </div>
        </Block>

        <Block
          className="settings-area-money"
          icon={<Wallet size={17} />}
          title="Para ve hedefler"
          note="Bütçe göstergesi, nakit akışı tahmini ve tasarruf hedefin için referanslar."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneySetting
              label="Aylık gelir planı (₺)"
              hint="Tahminlerde kullanılır; gelir kaydı oluşturmaz."
              value={profile.monthlyIncome}
              onCommit={(monthlyIncome) =>
                dispatch({ type: 'setProfile', profile: { monthlyIncome } })
              }
            />
            <MoneySetting
              label="Aylık harcama limiti (₺)"
              value={profile.spendingLimit}
              onCommit={(spendingLimit) =>
                dispatch({ type: 'setProfile', profile: { spendingLimit } })
              }
            />
            <MoneySetting
              label="Bugünkü nakit (₺)"
              hint="Nakit akışı tahmininin başlangıç tutarı."
              value={profile.currentBalance}
              onCommit={(currentBalance) =>
                dispatch({ type: 'setProfile', profile: { currentBalance } })
              }
            />
          </div>

          <div className="border-t border-line pt-4">
            <GoalBlock />
          </div>
        </Block>

        <div className="settings-area-prefs settings-group" aria-label="Tercihler ve veri">
          <Disclosure
            icon={<ShieldCheck size={17} />}
            title="Neta Pro"
            note={billing.isPro ? 'Abonelik veya kurucu erişimi aktif.' : 'Sınırsız kart, sınırsız ekstre ve derin analizler.'}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={billing.isPro ? 'positive' : 'neutral'}>
                  {billing.entitlement.grandfathered
                    ? 'Neta Pro (Kurucu)'
                    : billing.isPro
                      ? 'Neta Pro'
                      : 'Ücretsiz Plan'}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant={billing.isPro ? 'ghost' : 'primary'} size="sm" onClick={() => openPaywall('settings')}>
                  {billing.isPro ? 'Plan ayrıntıları' : 'Neta Pro’yu incele'}
                </Button>
                {billing.nativeBillingAvailable && (
                  <Button size="sm" disabled={billing.busy} onClick={() => void billing.restore()}>
                    Satın Alımları Geri Yükle
                  </Button>
                )}
                <a
                  href={getManageSubscriptionUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center px-2 text-label text-muted underline underline-offset-4"
                >
                  Aboneliği Yönet
                </a>
              </div>
              {billing.error && <p role="alert" className="text-label text-negative">{billing.error}</p>}
            </div>
          </Disclosure>

          <Disclosure icon={<CreditCard size={17} />} title="Bildirimler ve hatırlatmalar">
            <NotificationSettings />
          </Disclosure>

          <Disclosure
            icon={<Lock size={17} />}
            title="Uygulama kilidi"
            note="Bu oturum için PIN belirle."
          >
            <AppLock />
          </Disclosure>

          <Disclosure
            icon={<Database size={17} />}
            title="Veri ve yedekler"
            note="Dışa aktarma, dönem geçmişi ve geri yükleme."
          >
            <p className="num text-body font-medium text-ink">
              {historyReady && `${count(transactions.length)} işlem · `}{count(statements.length)} ekstre
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={openArchive}>
                <History size={16} aria-hidden="true" />
                Geçmişi ve yedekleri aç
              </Button>
            </div>
          </Disclosure>

          <Disclosure icon={<SlidersHorizontal size={17} />} title="Bulut hizmetleri ve tanılama">
            <div className="space-y-5">
              <CloudServicesSettings />
              <div className="border-t border-line pt-5">
                <DiagnosticsSettings />
              </div>
            </div>
          </Disclosure>

          <Disclosure
            icon={<FileText size={17} />}
            title="Gizlilik, KVKK ve yasal"
            note="6698 sayılı KVKK hakların, yasal metinler ve veri taşınabilirliği."
          >
            <PrivacyPolicyLink />
            <p className="mt-2 text-label leading-relaxed text-faint">
              Neta kişisel bütçe takip aracıdır; yatırım, vergi veya finansal danışmanlık sunmaz ve resmî banka kaydı
              yerine geçmez.
            </p>
          </Disclosure>

          <Disclosure
            icon={<Compass size={17} />}
            title="Neta’yı keşfet"
            note="Ekstre, harcama, bütçe ve gizlilik özelliklerini örnek verilerle dene."
          >
            <Button onClick={onShowOnboarding}>Tanıtımı yeniden izle</Button>
          </Disclosure>

          <Disclosure icon={<SlidersHorizontal size={17} />} title="Gelişmiş">
            <div className="space-y-6">
              <div>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-muted">
                  <input
                    type="checkbox"
                    name="useLocalOcr"
                    checked={settings.useLocalOcr}
                    onChange={(e) =>
                      dispatch({ type: 'setSettings', settings: { useLocalOcr: e.target.checked } })
                    }
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                  Taranmış PDF&apos;ler için yerel OCR servisini kullan
                </label>
                {settings.useLocalOcr && (
                  <div className="mt-3">
                    <Field
                      label="Servis adresi"
                      hint="Güvenlik gereği yalnızca localhost / 127.0.0.1 adresleri kabul edilir; bu oturum için geçerlidir."
                    >
                      <TextInput
                        name="ocrEndpoint"
                        type="url"
                        inputMode="url"
                        autoComplete="off"
                        spellCheck={false}
                        value={settings.ocrEndpoint}
                        aria-invalid={Boolean(settings.ocrEndpoint.trim() && !isSafeLocalOcrEndpoint(settings.ocrEndpoint))}
                        onChange={(e) =>
                          dispatch({ type: 'setSettings', settings: { ocrEndpoint: e.target.value } })
                        }
                      />
                    </Field>
                    {settings.ocrEndpoint.trim() && !isSafeLocalOcrEndpoint(settings.ocrEndpoint) && (
                      <p role="alert" className="mt-1.5 text-label text-negative">
                        Ekstre dosyaları dış sunuculara gönderilemez. Yalnızca yerel adres kullan (örn. http://127.0.0.1:8005/api/ocr).
                      </p>
                    )}
                  </div>
                )}
              </div>

              {rules.length > 0 && (
                <div className="border-t border-line pt-4">
                  <p className="mb-2.5 text-body text-muted">
                    {count(rules.length)} işyeri için kategori öğrenildi.
                  </p>
                  <Button
                    variant="danger"
                    onClick={() => setConfirmResetRules(true)}
                  >
                    Öğrenilenleri sıfırla
                  </Button>
                </div>
              )}
            </div>
          </Disclosure>
        </div>

        <ConfirmDialog
          open={confirmResetRules}
          title="Kategori kurallarını sıfırla"
          message="Mevcut kategoriler şimdilik korunur. Bu işyerlerinin kategorileri sonraki ekstre yüklemelerinde yeniden belirlenebilir."
          confirmLabel="Kuralları sıfırla"
          destructive
          onCancel={() => setConfirmResetRules(false)}
          onConfirm={() => {
            dispatch({ type: 'clearRules' })
            setConfirmResetRules(false)
            feedback({ message: 'Öğrenilen kategori kuralları sıfırlandı.' })
          }}
        />

        <p className="settings-version pt-2 text-center text-label text-faint">
          Neta {__APP_VERSION__}
        </p>
      </div>
    </div>
  )
}

function Block({
  icon,
  title,
  note,
  className,
  children,
}: {
  icon?: ReactNode
  title: string
  note?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={clsx('settings-block space-y-4', className)}>
      <div className="flex items-start gap-3">
        {icon && (
          <span className="settings-section-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-title font-semibold text-ink">{title}</h2>
          {note && <p className="mt-0.5 text-label text-muted">{note}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

function Disclosure({
  icon,
  title,
  note,
  children,
}: {
  icon?: ReactNode
  title: string
  note?: string
  children: ReactNode
}) {
  return (
    <details className="settings-disclosure">
      <summary>
        <h2 className="settings-disclosure-heading">
          {icon && <span className="settings-section-icon" aria-hidden="true">{icon}</span>}
          <span className="min-w-0 flex-1">
            <span className="block text-body font-medium text-ink">{title}</span>
            {note && <span className="block text-label font-normal text-muted">{note}</span>}
          </span>
          <ChevronDown size={17} className="settings-disclosure-chevron" aria-hidden="true" />
        </h2>
      </summary>
      <div className="settings-disclosure-body">{children}</div>
    </details>
  )
}

function GoalBlock() {
  const { state, dispatch } = useStore()
  const goal = state.profile.goal
  const [editing, setEditing] = useState(false)
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const feedback = useFeedback()

  if (goal && !editing) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius)] border border-line bg-sunken p-3.5">
        <p className="min-w-0 flex-1 text-body text-muted">
          Hedef <span className="num font-semibold text-ink">{money(goal.targetAmount)}</span> ·{' '}
          {monthLabel(goal.targetMonth)}
        </p>
        <Button size="sm" onClick={() => setEditing(true)}>
          Düzenle
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={() => setConfirmRemoval(true)}
        >
          Kaldır
        </Button>
        <ConfirmDialog
          open={confirmRemoval}
          title="Tasarruf hedefini kaldır"
          message="Hedef ve ilerleme göstergesi kaldırılacak. Gelir, gider ve varlık kayıtların korunur."
          confirmLabel="Hedefi kaldır"
          destructive
          onCancel={() => setConfirmRemoval(false)}
          onConfirm={() => {
            dispatch({ type: 'setProfile', profile: { goal: null } })
            setConfirmRemoval(false)
            feedback({ message: 'Tasarruf hedefi kaldırıldı.' })
          }}
        />
      </div>
    )
  }

  if (!goal && !editing) {
    return (
      <Button onClick={() => setEditing(true)}>
        <Target size={16} aria-hidden="true" />
        Tasarruf hedefi belirle
      </Button>
    )
  }

  return (
    <GoalForm
      initial={goal}
      onCancel={() => setEditing(false)}
      onSave={(next) => {
        dispatch({ type: 'setProfile', profile: { goal: next } })
        setEditing(false)
        feedback({ message: 'Tasarruf hedefi kaydedildi.' })
      }}
    />
  )
}

function GoalForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: SavingsGoal | null
  onSave: (goal: SavingsGoal) => void
  onCancel: () => void
}) {
  const currentMonth = monthOf(todayKey())
  const errorId = useId()

  const [targetAmount, setTargetAmount] = useState(
    initial ? settingAmountText(initial.targetAmount) : '',
  )
  const [targetMonth, setTargetMonth] = useState(initial?.targetMonth ?? '')
  const [startMonth, setStartMonth] = useState(initial?.startMonth ?? currentMonth)
  const [startingAmount, setStartingAmount] = useState(
    initial?.startingAmount ? settingAmountText(initial.startingAmount) : '',
  )

  const amount = settingAmount(targetAmount) ?? 0
  const starting = settingAmount(startingAmount) ?? 0
  const monthsSpan = targetMonth && startMonth ? monthDiff(startMonth, targetMonth) : null

  const error =
    monthsSpan !== null && monthsSpan < 0 ? 'Hedef ayı başlangıçtan önce olamaz.' : null
  const canSave = amount > 0 && !!targetMonth && !!startMonth && (monthsSpan ?? 0) >= 0

  return (
    <form
      className="space-y-4 rounded-[var(--radius-lg)] border border-line bg-sunken p-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSave) onSave({ targetAmount: amount, targetMonth, startMonth, startingAmount: starting })
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hedef tutar (₺)">
          <TextInput
            name="targetAmount"
            autoComplete="off"
            inputMode="decimal"
            placeholder="0"
            value={targetAmount}
            onChange={(e) => setTargetAmount(e.target.value)}
          />
        </Field>
        <Field label="Hedef ayı">
          <TextInput
            name="targetMonth"
            type="month"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
          />
        </Field>
        <Field label="Başlangıç ayı" hint="Birikime fiilen başladığın ay">
          <TextInput
            name="startMonth"
            type="month"
            value={startMonth}
            onChange={(e) => setStartMonth(e.target.value)}
          />
        </Field>
        <Field label="Başlangıç birikimi (₺)">
          <TextInput
            name="startingAmount"
            autoComplete="off"
            inputMode="decimal"
            placeholder="0"
            value={startingAmount}
            onChange={(e) => setStartingAmount(e.target.value)}
          />
        </Field>
      </div>

      {error && <p className="text-body text-negative" id={errorId} role="alert">{error}</p>}
      {!error && monthsSpan !== null && monthsSpan > 0 && (
        <p className="text-label text-faint">
          {monthsSpan} ay içinde ayda ortalama{' '}
          <strong className="num text-ink">
            {money(Math.round((amount - starting) / Math.max(monthsSpan, 1)))}
          </strong>{' '}
          biriktirmen gerekir.
        </p>
      )}

      <div className="flex gap-2">
        <Button
          type="submit"
          variant="primary"
          disabled={!canSave}
        >
          Kaydet
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Vazgeç
        </Button>
      </div>
    </form>
  )
}

function AppLock() {
  const { state, dispatch } = useStore()
  const { lockPinHash, lockPinSalt } = state.settings
  const hasPin = Boolean(lockPinHash && lockPinSalt)

  const [mode, setMode] = useState<'idle' | 'setup' | 'change' | 'remove'>('idle')
  const [currentPin, setCurrentPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setMode('idle')
    setCurrentPin('')
    setNewPin('')
    setConfirmPin('')
    setError(null)
  }

  const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, PIN_LENGTH)

  const confirmCurrentPin = async (): Promise<boolean> => {
    if (!lockPinHash || !lockPinSalt) return true
    return verifyPin(currentPin, lockPinSalt, lockPinHash)
  }

  const saveNewPin = async () => {
    setError(null)
    if (newPin.length !== PIN_LENGTH) {
      setError(`PIN ${PIN_LENGTH} haneli olmalı.`)
      return
    }
    if (newPin !== confirmPin) {
      setError("Girdiğin PIN'ler eşleşmiyor.")
      return
    }
    setBusy(true)
    if (mode === 'change' && !(await confirmCurrentPin())) {
      setError('Mevcut PIN yanlış.')
      setBusy(false)
      return
    }
    const salt = randomSalt()
    const hash = await hashPin(newPin, salt)
    dispatch({ type: 'setSettings', settings: { lockPinHash: hash, lockPinSalt: salt } })
    setBusy(false)
    reset()
  }

  const removePin = async () => {
    setError(null)
    setBusy(true)
    if (!(await confirmCurrentPin())) {
      setError('PIN yanlış.')
      setBusy(false)
      return
    }
    dispatch({ type: 'setSettings', settings: { lockPinHash: null, lockPinSalt: null } })
    setBusy(false)
    reset()
  }

  if (mode === 'idle') {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={hasPin ? 'positive' : 'neutral'}>
          {hasPin ? <Lock size={12} /> : <LockOpen size={12} />}
          {hasPin ? 'Açık' : 'Kapalı'}
        </Badge>
        {hasPin ? (
          <>
            <Button size="sm" onClick={() => setMode('change')}>
              PIN değiştir
            </Button>
            <Button size="sm" variant="danger" onClick={() => setMode('remove')}>
              Kaldır
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={() => setMode('setup')}>
            <ShieldCheck size={14} />
            PIN belirle
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4 rounded-[var(--radius-lg)] border border-line bg-sunken p-4">
      {(mode === 'change' || mode === 'remove') && (
        <Field label="Mevcut PIN">
          <TextInput
            type="password"
            inputMode="numeric"
            name="currentPin"
            autoComplete="current-password"
            value={currentPin}
            onChange={(e) => setCurrentPin(digitsOnly(e.target.value))}
            placeholder="••••"
          />
        </Field>
      )}

      {mode !== 'remove' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Yeni PIN" hint={`${PIN_LENGTH} haneli`}>
            <TextInput
              type="password"
              inputMode="numeric"
              name="newPin"
              autoComplete="new-password"
              value={newPin}
              onChange={(e) => setNewPin(digitsOnly(e.target.value))}
              placeholder="••••"
            />
          </Field>
          <Field label="Tekrar">
            <TextInput
              type="password"
              inputMode="numeric"
              name="confirmPin"
              autoComplete="new-password"
              value={confirmPin}
              onChange={(e) => setConfirmPin(digitsOnly(e.target.value))}
              placeholder="••••"
            />
          </Field>
        </div>
      )}

      {error && <p className="text-body text-negative" role="alert">{error}</p>}

      <div className="flex gap-2">
        {mode === 'remove' ? (
          <Button variant="danger" disabled={busy} onClick={removePin}>
            Kilidi kaldır
          </Button>
        ) : (
          <Button variant="primary" disabled={busy} onClick={saveNewPin}>
            Kaydet
          </Button>
        )}
        <Button variant="ghost" onClick={reset}>
          Vazgeç
        </Button>
      </div>

      <p className="text-label text-faint">
        PIN bu oturumun belleğinde tutulur ve çıkışta temizlenir.
      </p>
    </div>
  )
}
