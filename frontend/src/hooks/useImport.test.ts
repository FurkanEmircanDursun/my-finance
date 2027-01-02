import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { initialState, reducer, type AppState } from '../store/state'
import type { Action } from '../store/state'
import { parseStatementText } from '../ingest/pipeline'
import { AKBANK_COLUMNS, AKBANK_NO_ACTIVITY } from '../ingest/fixtures'
import { buildCardPeriods, importCardChoices, importedCardDraft, linkImportedCard } from '../domain/cardLifecycle'
import type { CreditCard, ParseResult, Statement } from '../domain/types'
import { buildLedger } from '../analytics/ledger'
import { useImport } from './useImport'

const harness = vi.hoisted(() => ({
  state: null as AppState | null,
  authUser: null as { displayName?: string | null } | null,
  dispatch: vi.fn(),
  parseFile: vi.fn(),
}))
vi.mock('../store/AppStore', () => ({ useStore: () => ({ state: harness.state, authUser: harness.authUser, dispatch: harness.dispatch }) }))
vi.mock('../ingest/pipeline', async original => ({ ...await original<typeof import('../ingest/pipeline')>(), parseFile: harness.parseFile }))
vi.mock('../platform/analytics', () => ({ trackProductEvent: vi.fn().mockResolvedValue(undefined) }))

const parsed: ParseResult = parseStatementText(AKBANK_COLUMNS, { rules: [], engine: 'text', fileName: 'statement.txt' })
const file = { name: 'statement.txt', size: 100 } as File
let importer: ReturnType<typeof useImport>
function Harness() { importer = useImport(); return null }
function render() { renderToStaticMarkup(createElement(Harness)); return importer }

beforeEach(() => {
  vi.clearAllMocks()
  harness.state = { ...initialState, hydrated: true }
  harness.authUser = null
  harness.dispatch.mockImplementation((action: Action) => { harness.state = reducer(harness.state!, action) })
  harness.parseFile.mockResolvedValue(parsed)
})

describe('physical card import and explicit save lifecycle', () => {
  it('reserves identity before dedupe, imports rows, and does not save card preferences without consent', async () => {
    const outcomes = await render().run([file])
    const statement = outcomes![0].statement!
    expect(outcomes![0].added).toBe(parsed.transactions.length)
    expect(statement.cardId).toBeTruthy()
    expect(harness.state!.transactions.every(row => row.cardId === statement.cardId)).toBe(true)
    expect(harness.state!.profile.cards).toEqual([])
    expect(importedCardDraft(statement, [], [])?.id).toBe(statement.cardId)
  })
  it('re-imports a declined-save card without duplicating its purchases', async () => {
    const first = await render().run([file])
    const ids = harness.state!.transactions.map(row => row.id)
    const second = await render().run([file])
    expect(second![0].statement!.cardId).toBe(first![0].statement!.cardId)
    expect(second![0].added).toBe(0)
    expect(second![0].duplicates).toBe(parsed.transactions.length)
    expect(harness.state!.transactions.map(row => row.id)).toEqual(ids)
  })
  it('replaces an outdated cycle with the balanced read and preserves user categories', async () => {
    const original = (await render().run([file]))![0].statement!
    const oldRows = harness.state!.transactions
    const corrected = oldRows.find(row => row.kind === 'expense')!
    const kept = oldRows.find(row => row.id !== corrected.id)!
    const badRead = { ...corrected, id: 'old-bad-amount', amount: 62_919_200, category: 'market', categoryLocked: true } as const
    const phantom = { ...badRead, id: 'old-extra-row', raw: 'old extra row' }
    const unrelated = { ...badRead, id: 'unrelated-row', statementId: 'different-cycle' }
    harness.state = {
      ...harness.state!,
      transactions: [...oldRows.filter(row => row.id !== corrected.id), badRead, phantom, unrelated],
    }
    expect(buildLedger(original, harness.state.transactions).status).toBe('mismatch')

    const outcomes = await render().run([file, file], original.cardId)
    const saved = harness.state!.statements[0]
    expect(saved).toMatchObject({ id: original.id, transactionCount: parsed.transactions.length, importedAt: original.importedAt })
    expect(outcomes!.map(outcome => outcome.added)).toEqual([1, 0])
    expect(buildLedger(saved, harness.state!.transactions)).toMatchObject({ status: 'match', delta: 0 })
    expect(harness.state!.transactions).toContainEqual(kept)
    expect(harness.state!.transactions).toContainEqual(unrelated)
    expect(harness.state!.transactions.find(row => row.id === corrected.id)).toMatchObject({
      amount: corrected.amount, category: 'market', categoryLocked: true,
    })
    expect(harness.state!.transactions.some(row => [badRead.id, phantom.id].includes(row.id))).toBe(false)
  })
  it.each([
    { skipped: 1 },
    { reconciliation: { ...parsed.reconciliation, status: 'mismatch' as const, delta: 1 } },
  ])('protects the archive when statement validation fails', async failure => {
    const first = (await render().run([file]))![0].statement!
    const before = harness.state!
    harness.parseFile.mockResolvedValue({ ...parsed, ...failure })

    const outcomes = await render().run([file], first.cardId)

    expect(outcomes![0]).toMatchObject({ ok: false, added: 0, error: expect.stringContaining('Hiçbir hareket kaydedilmedi') })
    expect(harness.state!.transactions).toEqual(before.transactions)
    expect(harness.state!.statements).toEqual(before.statements)
  })

  it('rejects a PDF with unreadable cover totals without recording movements', async () => {
    const partial = { ...parsed, reconciliation: { ...parsed.reconciliation, status: 'unverified' as const } }
    harness.parseFile.mockResolvedValue(partial)
    const pdf = new File(['%PDF-1.7 incomplete'], 'incomplete.pdf', { type: 'application/pdf' })
    const outcome = (await render().run([pdf]))?.[0]
    expect(outcome).toMatchObject({ ok: false, added: 0, error: expect.stringContaining('önceki bakiyesi okunamadı') })
    expect(harness.state!.transactions).toEqual([])
    expect(harness.state!.statements).toEqual([])
  })
  it('keeps identical purchases from a second physical card when the user selects new card', async () => {
    const first = await render().run([file])
    const card = importedCardDraft(first![0].statement!, [], [])!
    harness.dispatch({ type: 'upsertCard', card })
    const second = await render().run([file], undefined, true)
    expect(second![0].ok).toBe(true)
    expect(second![0].added).toBe(parsed.transactions.length)
    expect(second![0].statement!.cardId).not.toBe(card.id)
    expect(harness.state!.transactions).toHaveLength(parsed.transactions.length * 2)
    expect(harness.state!.profile.cards).toHaveLength(1)
  })
  it('keeps two declined-save physical cards distinct and lets either identity be selected for reimport', async () => {
    const first = (await render().run([file]))![0].statement!
    const second = (await render().run([file], undefined, true))![0].statement!
    expect(second.cardId).not.toBe(first.cardId)
    expect(harness.state!.profile.cards).toEqual([])
    expect(harness.state!.transactions).toHaveLength(parsed.transactions.length * 2)
    expect(importCardChoices([], harness.state!.statements).map(choice => choice.card.id).sort()).toEqual([first.cardId, second.cardId].sort())
    const ambiguous = (await render().run([file]))![0]
    expect(ambiguous.ok).toBe(false)
    for (const statement of [first, second]) {
      const repeated = (await render().run([file], statement.cardId))![0]
      expect(repeated).toMatchObject({ ok: true, added: 0, duplicates: parsed.transactions.length })
      expect(repeated.statement!.id).toBe(statement.id)
    }
    expect(harness.state!.transactions).toHaveLength(parsed.transactions.length * 2)
  })
  it('preserves the new imported identity across save and reimport even when its name matches an archived card', async () => {
    const oldStatement = (await render().run([file]))![0].statement!
    const oldCard = importedCardDraft(oldStatement, [], [])!
    harness.dispatch({ type: 'upsertCard', card: oldCard })
    harness.dispatch({ type: 'removeCard', cardId: oldCard.id })
    const oldIds = harness.state!.transactions.map(row => row.id).sort()
    const fresh = (await render().run([file], undefined, true))![0].statement!
    const newCard = importedCardDraft(fresh, [oldCard], [])!
    expect(newCard.id).not.toBe(oldCard.id)
    harness.dispatch({ type: 'upsertCard', card: newCard })
    harness.dispatch({ type: 'import', transactions: [], outcomes: [], statements: [linkImportedCard(fresh, newCard)] })
    expect(harness.state!.profile.cards).toEqual([newCard])
    expect(harness.state!.profile.archivedCards).toEqual([oldCard])
    const repeated = (await render().run([file], newCard.id))![0]
    expect(repeated).toMatchObject({ ok: true, added: 0, duplicates: parsed.transactions.length })
    expect(repeated.statement!.cardId).toBe(newCard.id)
    expect(harness.state!.transactions.filter(row => row.cardId === oldCard.id).map(row => row.id).sort()).toEqual(oldIds)
    expect(harness.state!.transactions).toHaveLength(parsed.transactions.length * 2)
  })
  it('persists a verified empty cycle and clears the matching missing-statement state', async () => {
    const empty = parseStatementText(AKBANK_NO_ACTIVITY, { rules: [], engine: 'text', fileName: 'empty.txt' })
    const card: CreditCard = { id: 'no-activity', bank: 'akbank', name: 'Axess', statementDay: 26, entryDay: 27, remindersEnabled: true }
    harness.dispatch({ type: 'upsertCard', card })
    harness.parseFile.mockResolvedValue(empty)
    const options = () => ({ cards: [card], statements: harness.state!.statements, transactions: harness.state!.transactions, month: '2026-09' as const, today: '2026-11-14' as const })
    expect(buildCardPeriods(options())[0].status).toBe('missing')
    const first = (await render().run([file], card.id))![0]
    expect(first).toMatchObject({ ok: true, added: 0, duplicates: 0 })
    expect(harness.state!.statements).toHaveLength(1)
    expect(buildCardPeriods(options())[0]).toMatchObject({ status: 'ready', netSpend: 0 })
    expect(harness.state!.transactions).toEqual([])
    const repeated = (await render().run([file], card.id))![0]
    expect(repeated.statement!.id).toBe(first.statement!.id)
    expect(harness.state!.statements).toHaveLength(1)
  })
  it('links legacy imports while retaining their original transaction IDs and totals', async () => {
    const statement: Statement = { id: 'legacy', bank: parsed.bank, accountLabel: parsed.accountLabel, label: parsed.label, fileName: file.name,
      periodStart: parsed.periodStart, periodEnd: parsed.periodEnd, dueDate: parsed.dueDate, importedAt: 1, engine: 'text', skippedCount: 0, transactionCount: parsed.transactions.length }
    harness.state = { ...initialState, hydrated: true, statements: [statement], transactions: parsed.transactions.map(row => ({ ...row, statementId: statement.id })) }
    const ids = harness.state.transactions.map(row => row.id).sort()
    const total = harness.state.transactions.reduce((sum, row) => sum + row.amount, 0)
    const outcomes = await render().run([file])
    expect(outcomes![0].added).toBe(0)
    expect(harness.state.transactions.map(row => row.id).sort()).toEqual(ids)
    expect(harness.state.transactions.reduce((sum, row) => sum + row.amount, 0)).toBe(total)
    expect(harness.state.transactions.every(row => row.cardId === outcomes![0].statement!.cardId)).toBe(true)
  })
  it('never attaches another selected physical card to an unrelated unlinked legacy statement', async () => {
    const legacy: Statement = { id: 'legacy-other-card', bank: parsed.bank, accountLabel: parsed.accountLabel, label: parsed.label, fileName: file.name,
      periodStart: parsed.periodStart, periodEnd: parsed.periodEnd, dueDate: parsed.dueDate, importedAt: 1, engine: 'text', skippedCount: 0, transactionCount: parsed.transactions.length }
    harness.state = { ...initialState, hydrated: true, statements: [legacy], transactions: parsed.transactions.map(row => ({ ...row, statementId: legacy.id })) }
    const fresh = (await render().run([file], undefined, true))![0].statement!
    const repeated = (await render().run([file], fresh.cardId))![0]
    expect(repeated).toMatchObject({ ok: true, added: 0, duplicates: parsed.transactions.length })
    expect(repeated.statement!.id).toBe(fresh.id)
    expect(harness.state!.statements.find(statement => statement.id === legacy.id)?.cardId).toBeUndefined()
    expect(harness.state!.transactions.filter(row => row.statementId === legacy.id).every(row => !row.cardId)).toBe(true)
    expect(harness.state!.transactions).toHaveLength(parsed.transactions.length * 2)
  })
  it('rejects a wrong-bank card selection without adding any financial records', async () => {
    const card: CreditCard = { id: 'wrong-bank', bank: 'garanti', name: 'Bonus', statementDay: 20, entryDay: 21, remindersEnabled: true }
    harness.dispatch({ type: 'upsertCard', card })
    const outcomes = await render().run([file], card.id)
    expect(outcomes![0].ok).toBe(false)
    expect(outcomes![0].error).toContain('ait değil')
    expect(harness.state!.transactions).toEqual([])
    expect(harness.state!.statements).toEqual([])
  })

  it('requires review confirmation for a different cardholder and blocks when cancelled or headless', async () => {
    harness.authUser = { displayName: 'Furkan Dursun' }
    harness.parseFile.mockResolvedValueOnce({ ...parsed, cardholderName: 'Ahmet Yılmaz' })
    const rejectReview = vi.fn(async (items) => {
      expect(items[0].warnings?.[0]).toMatchObject({
        code: 'different_holder_account',
        requiresExplicitConfirm: true,
        expectedConfirmName: 'Ahmet Yılmaz',
      })
      return false
    })
    const cancelled = await render().run([file], undefined, false, undefined, rejectReview)
    expect(rejectReview).toHaveBeenCalledOnce()
    expect(cancelled).toBeUndefined()
    expect(harness.state!.transactions).toEqual([])
    expect(harness.state!.statements).toEqual([])

    // Headless (no review callback) still refuses foreign cardholders automatically.
    harness.parseFile.mockResolvedValueOnce({ ...parsed, cardholderName: 'Ahmet Yılmaz' })
    const headless = await render().run([file])
    expect(headless![0]).toMatchObject({
      ok: false,
      added: 0,
      errorCode: 'different_holder',
      cardholderName: 'Ahmet Yılmaz',
    })
    expect(harness.state!.statements).toEqual([])

    // Once the user confirms in review (after typing the name), the statement is saved.
    harness.parseFile.mockResolvedValueOnce({ ...parsed, cardholderName: 'Ahmet Yılmaz' })
    const approveReview = vi.fn(async () => true)
    const approved = await render().run([file], undefined, false, undefined, approveReview)
    expect(approveReview).toHaveBeenCalledOnce()
    expect(approved![0].ok).toBe(true)
    expect(harness.state!.statements).toHaveLength(1)
  })

  it('refuses headless mixing of statements from two different people in the same batch or after an existing owner', async () => {
    const fileA = { name: 'owner.pdf', size: 100 } as File
    const fileB = { name: 'other.pdf', size: 100 } as File
    harness.parseFile
      .mockResolvedValueOnce({ ...parsed, cardholderName: 'Deniz Kaya', reportedCardLast4: '1111' })
      .mockResolvedValueOnce({ ...parsed, cardholderName: 'Mert Demir', reportedCardLast4: '2222' })
    const outcomes = await render().run([fileA, fileB])
    expect(outcomes![0].ok).toBe(true)
    expect(outcomes![1]).toMatchObject({ ok: false, errorCode: 'different_holder', cardholderName: 'Mert Demir' })
    expect(harness.state!.statements).toHaveLength(1)

    // Subsequent headless upload belonging to yet another person is also rejected against existing cardholder.
    harness.parseFile.mockResolvedValueOnce({ ...parsed, cardholderName: 'Selin Aydın', reportedCardLast4: '3333' })
    const later = await render().run([{ name: 'third.pdf', size: 100 } as File])
    expect(later![0]).toMatchObject({ ok: false, errorCode: 'different_holder', cardholderName: 'Selin Aydın' })
    expect(harness.state!.statements).toHaveLength(1)
  })

  it('imports multiple cards of the same bank (1-to-N) automatically without requiring pre-selection', async () => {
    const savedCard: CreditCard = { id: 'card-saved', bank: 'akbank', name: 'Axess', last4: '1111', statementDay: 20, entryDay: 21, remindersEnabled: true }
    harness.dispatch({ type: 'upsertCard', card: savedCard })
    const secondCardPdf = { name: 'second-card.pdf', size: 100 } as File
    harness.parseFile.mockResolvedValueOnce({ ...parsed, reportedCardLast4: '2222' })

    const outcomes = await render().run([secondCardPdf])
    expect(outcomes![0].ok).toBe(true)
    expect(outcomes![0].statement!.cardId).not.toBe(savedCard.id)
    expect(importedCardDraft(outcomes![0].statement!, [], [savedCard.id])).toMatchObject({
      bank: 'akbank',
      last4: '2222',
    })
  })

  it('blocks mismatched statements by default with reconciliation details and allows explicit warning override', async () => {
    const mismatched = {
      ...parsed,
      reconciliation: {
        ...parsed.reconciliation,
        status: 'mismatch' as const,
        expectedCharges: (parsed.reconciliation.parsedCharges ?? 0) + 10_000,
        delta: -10_000,
      },
    }
    const pdf = { name: 'mismatched.pdf', size: 100 } as File
    harness.parseFile.mockResolvedValueOnce(mismatched)

    const blocked = (await render().run([pdf]))![0]
    expect(blocked).toMatchObject({
      ok: false,
      errorCode: 'reconciliation',
      reconciliationDetail: {
        bank: parsed.bank,
        parsedRowCount: parsed.transactions.length,
        skippedCount: 0,
        reconciliation: { status: 'mismatch', delta: -10_000 },
      },
    })
    expect(harness.state!.statements).toHaveLength(0)

    harness.parseFile.mockResolvedValueOnce(mismatched)
    const forced = (await render().run([pdf], undefined, false, undefined, undefined, true))![0]
    expect(forced.ok).toBe(true)
    expect(forced.statement?.reconciliation?.status).toBe('mismatch')
    expect(harness.state!.statements).toHaveLength(1)
  })
})
