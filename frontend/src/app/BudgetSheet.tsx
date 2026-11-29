import { useId, useRef, useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { FlowScreen } from '../ui/Modal'
import { Button, TextInput } from '../ui/primitives'
import { useFeedback } from '../ui/Feedback'
import { useStore } from '../store/AppStore'
import { toMajor } from '../core/money'
import { entryAmount } from '../domain/entry'
import { SORTED_CATEGORIES } from '../domain/categories'
import { hapticImpact } from '../platform/haptics'

const editableCategories = SORTED_CATEGORIES.filter((category) => category.nature !== 'neutral')
const amountError = 'Bir tutar gir (ör. 1.250,50) veya alanı boş bırak.'
const validValue = (raw: string) => !raw.trim() || entryAmount(raw) !== null
const initialValue = (amount: number) => amount > 0 ? String(toMajor(amount)).replace('.', ',') : ''

export function BudgetSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { state, dispatch } = useStore()
  const feedback = useFeedback()
  const formId = useId()
  const totalId = `${formId}-total`
  const categoryLimits = useRef<HTMLDetailsElement>(null)
  const [total, setTotal] = useState(() => initialValue(state.profile.spendingLimit))
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      state.profile.budgets.map((b) => [b.category, initialValue(b.limit)]),
    ),
  )
  const invalidTotal = !validValue(total)

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const invalidField = event.currentTarget.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
    if (invalidField) {
      if (categoryLimits.current?.contains(invalidField)) categoryLimits.current.open = true
      invalidField.focus()
      return
    }
    hapticImpact()
    dispatch({
      type: 'setProfile',
      profile: {
        spendingLimit: entryAmount(total) ?? 0,
        budgets: SORTED_CATEGORIES.flatMap((def) => {
          const limit = entryAmount(drafts[def.id] ?? '')
          return limit ? [{ category: def.id, limit }] : []
        }),
      },
    })
    onClose()
    feedback({ message: 'Bütçe limitleri kaydedildi.' })
  }

  return (
    <FlowScreen
      open={open}
      onClose={onClose}
      title="Bütçe limitleri"
      description="Aylık toplam veya kategori başına bir harcama limiti belirle."
      footer={
        <Button variant="primary" type="submit" form={formId}>
          <Check size={16} aria-hidden="true" /> Limitleri kaydet
        </Button>
      }
    >
      <form id={formId} onSubmit={save} noValidate>
        <div>
          <label htmlFor={totalId} className="mb-1.5 block text-label font-medium text-ink">
            Toplam aylık harcama limiti (TL)
          </label>
          <TextInput
            id={totalId}
            name="monthly-spending-limit"
            inputMode="decimal"
            autoComplete="off"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
            placeholder="30.000…"
            aria-invalid={invalidTotal || undefined}
            aria-describedby={invalidTotal ? `${totalId}-error` : `${totalId}-hint`}
          />
          <p id={`${totalId}-hint`} className="mt-1.5 text-label text-muted">
            Toplam limiti kaldırmak için boş bırak.
          </p>
          {invalidTotal && (
            <p id={`${totalId}-error`} role="status" className="mt-1.5 text-label text-negative">{amountError}</p>
          )}
        </div>

        <details ref={categoryLimits} className="mt-5 border-t border-line pt-3">
          <summary className="min-h-[44px] cursor-pointer py-3 text-body font-medium text-ink">
            Kategori limitleri (TL)
          </summary>
          <ul className="divide-y divide-line">
            {editableCategories.map((category) => {
              const value = drafts[category.id] ?? ''
              const invalid = !validValue(value)
              const inputId = `${formId}-${category.id}`
              return (
                <li key={category.id} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-3 gap-y-1.5 py-2 sm:grid-cols-[minmax(0,1fr)_9rem]">
                  <label htmlFor={inputId} className="flex min-h-[44px] min-w-0 items-center gap-2.5 text-body text-ink">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: category.color }} />
                    <span className="min-w-0 break-words">{category.label}</span>
                  </label>
                  <TextInput
                    id={inputId}
                    name={`category-limit-${category.id}`}
                    inputMode="decimal"
                    autoComplete="off"
                    className="text-right"
                    placeholder="—"
                    value={value}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [category.id]: e.target.value }))}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? `${inputId}-error` : undefined}
                  />
                  {invalid && (
                    <p id={`${inputId}-error`} role="status" className="col-span-2 text-label text-negative">{amountError}</p>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      </form>
    </FlowScreen>
  )
}
