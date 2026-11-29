import { trackProductEvent } from '../platform/analytics'
import { hapticImpact } from '../platform/haptics'
import { useId, useState, type FormEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { uid } from '../core/hash'
import { cardBankLabel, cardDisplayName, isCardDay } from '../domain/cards'
import { cardBanks } from '../domain/banks'
import type { CardBank, CreditCard } from '../domain/types'
import { Button, Field, TextInput } from '../ui/primitives'
import { Select } from '../ui/Select'
import { CARD_COLOR_PRESETS, PhysicalCard } from '../ui/PhysicalCard'
import '../styles/cards.css'

export function CardEditor({
  initial,
  onSave,
  onCancel,
  submitLabel,
  existingCards = [],
}: {
  initial?: CreditCard
  onSave: (card: CreditCard) => void
  onCancel?: () => void
  submitLabel?: string
  existingCards?: readonly CreditCard[]
}) {
  const id = useId()
  const [bank, setBank] = useState<CardBank>(initial?.bank ?? 'akbank')
  const suggestedName = (b: CardBank) =>
    b === 'akbank' ? 'Akbank Axess' : b === 'garanti' ? 'Garanti Bonus' : b === 'other' ? '' : cardBankLabel(b)
  const [name, setName] = useState(initial?.name ?? suggestedName('akbank'))
  const [last4, setLast4] = useState(initial?.last4 ?? '')
  const [color, setColor] = useState<string>(initial?.color ?? '')
  const [statementDay, setStatementDay] = useState(initial?.statementDay ? String(initial.statementDay) : '')
  const [entryDay, setEntryDay] = useState(initial?.entryDay ? String(initial.entryDay) : '')
  const [remindersEnabled, setRemindersEnabled] = useState(initial?.remindersEnabled !== false)
  const [submitted, setSubmitted] = useState(false)
  const draft: CreditCard = {
    id: initial?.id ?? '',
    bank,
    name: name.trim(),
    ...(last4 ? { last4 } : {}),
    ...(color ? { color } : {}),
    statementDay: Number(statementDay),
    entryDay: Number(entryDay),
    remindersEnabled,
  }
  const displayName = cardDisplayName(draft).toLocaleLowerCase('tr-TR')
  const duplicate = existingCards.some((item) =>
    item.id !== draft.id && cardDisplayName(item).toLocaleLowerCase('tr-TR') === displayName,
  )
  const nameError = !name.trim()
    ? submitted ? 'Kartına kısa bir ad ver.' : ''
    : duplicate ? 'Bu adla bir kartın var. Farklı bir ad veya son 4 hane kullan.' : ''
  const last4Error = last4 && !/^\d{4}$/.test(last4) ? 'Son 4 haneyi gir veya alanı boş bırak.' : ''
  const statementValid = isCardDay(draft.statementDay)
  const entryValid = isCardDay(draft.entryDay)
  const statementError = (submitted || Boolean(statementDay)) && !statementValid
  const entryError = (submitted || Boolean(entryDay)) && !entryValid

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    const invalidField = !draft.name || duplicate ? 'name' : last4Error ? 'last4'
      : !statementValid ? 'statementDay' : !entryValid ? 'entryDay' : null
    if (invalidField) {
      const input = event.currentTarget.elements.namedItem(invalidField)
      if (input instanceof HTMLInputElement) input.focus()
      return
    }
    hapticImpact()
    if (!initial) void trackProductEvent('card_added')
    onSave({ ...draft, id: draft.id || uid('card-') })
  }

  return (
    <form onSubmit={save} className="space-y-4" noValidate>
      <PhysicalCard
        bank={bank}
        bankLabel={cardBankLabel(bank)}
        name={name.trim() || 'Kart adı'}
        last4={last4 || undefined}
        color={color || undefined}
        badge={
          statementDay && isCardDay(Number(statementDay)) ? (
            <span className="card-statement-status card-statement-status--upcoming">
              Kesim: Ayın {statementDay}. günü
            </span>
          ) : undefined
        }
        compact
      />

      <Field
        label="Banka"
        hint={initial ? 'Banka değişikliği için yeni kart ekleyebilirsin.' : undefined}
      >
        <Select
          ariaLabel="Banka seçimi"
          value={bank}
          disabled={Boolean(initial)}
          onChange={(next) => {
            const value = next as CardBank
            setBank(value)
            if (name === suggestedName(bank)) setName(suggestedName(value))
          }}
          options={cardBanks.map((bankId) => ({
            value: bankId,
            label: cardBankLabel(bankId),
          }))}
        />
      </Field>

      <Field label="Kart adı" hint="Örneğin: Ev harcamaları veya Bonus kartım">
        <TextInput
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={40}
          required
          autoComplete="off"
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? `${id}-name-error` : undefined}
        />
        {nameError && <span id={`${id}-name-error`} className="card-field-error" role="alert">{nameError}</span>}
      </Field>

      <Field label="Son 4 hane (isteğe bağlı)" hint="Kartları ayırt etmek için. Tam kart numaranı girme.">
        <TextInput
          name="last4"
          value={last4}
          onChange={(event) => setLast4(event.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          maxLength={4}
          placeholder="1234"
          autoComplete="off"
          aria-invalid={Boolean(last4Error)}
          aria-describedby={last4Error ? `${id}-last4-error` : undefined}
        />
        {last4Error && <span id={`${id}-last4-error`} className="card-field-error" role="alert">{last4Error}</span>}
      </Field>

      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
        <Field label="Ekstre kesim günü (1–31)">
          <TextInput
            type="number"
            name="statementDay"
            autoComplete="off"
            min={1}
            max={31}
            step={1}
            inputMode="numeric"
            placeholder="Örn. 20"
            value={statementDay}
            onChange={(event) => setStatementDay(event.target.value)}
            required
            aria-invalid={Boolean(statementError)}
            aria-describedby={statementError ? `${id}-statement-error` : undefined}
          />
          {statementError && <span id={`${id}-statement-error`} className="card-field-error" role="alert">1–31 arasında bir gün gir.</span>}
        </Field>
        <Field label="Aylık veri giriş günü (1–31)">
          <TextInput
            type="number"
            name="entryDay"
            autoComplete="off"
            min={1}
            max={31}
            step={1}
            inputMode="numeric"
            placeholder="Örn. 21"
            value={entryDay}
            onChange={(event) => setEntryDay(event.target.value)}
            required
            aria-invalid={Boolean(entryError)}
            aria-describedby={entryError ? `${id}-entry-error` : undefined}
          />
          {entryError && <span id={`${id}-entry-error`} className="card-field-error" role="alert">1–31 arasında bir gün gir.</span>}
        </Field>
      </div>

      <p className="text-label text-faint">
        Seçtiğin gün kısa aylarda yoksa ayın son günü kullanılır.
      </p>

      <label htmlFor={`${id}-reminders`} className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-ink">
        <input
          id={`${id}-reminders`}
          type="checkbox"
          name="remindersEnabled"
          checked={remindersEnabled}
          onChange={(event) => setRemindersEnabled(event.target.checked)}
          className="h-5 w-5 accent-[var(--accent)]"
        />
        Bu kartın tarihlerini hatırlat
      </label>

      <details className="card-management card-color-options">
        <summary>Kart rengi <ChevronDown size={14} aria-hidden="true" /></summary>
        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Kart rengi</legend>
          <label className="card-color-option card-color-option--default">
            <input type="radio" name={`${id}-color`} checked={color === ''} onChange={() => setColor('')} />
            <span>Banka rengi</span>
          </label>
          {CARD_COLOR_PRESETS.map((preset) => {
            const active = color === preset.id
            return (
              <label key={preset.id} className="card-color-option" title={preset.label}>
                <input
                  type="radio"
                  name={`${id}-color`}
                  aria-label={preset.label}
                  checked={active}
                  onChange={() => setColor(preset.id)}
                />
                <span style={{ background: preset.swatch }}>
                  {active && <Check size={15} className="text-white" strokeWidth={2.6} aria-hidden="true" />}
                </span>
              </label>
            )
          })}
        </fieldset>
      </details>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" variant="primary" className="flex-1">
          {submitLabel ?? (initial ? 'Değişiklikleri kaydet' : 'Kartı ekle')}
        </Button>
        {onCancel && <Button onClick={onCancel}>Vazgeç</Button>}
      </div>
    </form>
  )
}
