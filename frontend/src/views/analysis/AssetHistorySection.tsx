import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Area, CartesianGrid, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { LongitudinalAnalysis } from '../../analytics/longitudinal'
import { addMonths, daysInMonth, eachMonth, fullDayLabel } from '../../core/date'
import { money2, moneyCompact } from '../../core/money'
import { entryAmount } from '../../domain/entry'
import { assetValuationDay, createManualAssetValuation, upsertAssetValuation } from '../../domain/assetsHistory'
import { useFinancialData } from '../../store/AppStore'
import { Button, Field, TextInput } from '../../ui/primitives'
import { FlowScreen } from '../../ui/Modal'
import { useFeedback } from '../../ui/Feedback'
import { MoneyTooltip, Panel, Summary, amount, axis, coverageLabels, pct, shortMonth, weekdayShort } from './analysisHelpers'

export function AnalysisTablesTab({
  report,
  privateMode = false,
}: {
  report: LongitudinalAnalysis
  privateMode?: boolean
  onEditAssetHistory?: () => void
}) {
  return (
    <>
      <Panel title="Harcama alışkanlıkların" description="Seçili dönemdeki alışveriş kayıtlarından.">
        <dl className="analysis-habits">
          <Summary
            label="Alışveriş başına ortalama"
            value={privateMode ? '••••' : amount(report.habits.averageTicket)}
            note={`${report.totals.purchases} alışveriş`}
          />
          <Summary
            label="Ortanca alışveriş"
            value={privateMode ? '••••' : amount(report.habits.medianTicket)}
            note="Büyük tutarlardan daha az etkilenir"
          />
          <Summary
            label="Hafta sonu payı"
            value={
              privateMode
                ? '••%'
                : report.habits.weekendShare === null
                  ? '—'
                  : Math.round(report.habits.weekendShare * 100) + '%'
            }
            note="Brüt alışveriş tutarı içinde"
          />
          <Summary
            label="Tekrar gittiğin işyerleri"
            value={String(report.habits.repeatMerchants)}
            note={`${report.habits.activeDays} alışveriş yapılan gün`}
          />
        </dl>
        <div className="analysis-weekdays">
          {report.weekday.map((day) => (
            <div key={day.index}>
              <span title={day.label}>{weekdayShort[day.index]}</span>
              <div>
                <i style={{ width: Math.max(0, day.share * 100) + '%' }} />
              </div>
              <strong className="num">{day.count}</strong>
            </div>
          ))}
        </div>
        <p className="analysis-caption">
          Gün çubukları brüt harcama payını, alttaki sayılar alışveriş adedini gösterir.
        </p>
        {report.merchants.length > 0 && (
          <div
            className="analysis-table-scroll mizan-scroll-box mizan-scroll-box--md overflow-x-auto"
            role="region"
            tabIndex={0}
            aria-label="İşyeri harcamaları"
          >
            <table className="analysis-table">
              <thead>
                <tr>
                  <th>İşyeri</th>
                  <th>Alışveriş</th>
                  <th>Kayıtlı ay</th>
                  <th>Net harcama</th>
                </tr>
              </thead>
              <tbody>
                {report.merchants.slice(0, 20).map((row) => (
                  <tr key={row.merchant}>
                    <th>{row.label}</th>
                    <td>{row.count}</td>
                    <td>{row.months}</td>
                    <td className="num font-semibold" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : amount(row.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Ay ay, tüm kayıtların"
        description="Grafiklerin sayısal karşılığı. Kart borcu ödemeleri yeniden gider sayılmaz."
      >
        {report.monthly.length > 0 ? (
          <div
            className="analysis-table-scroll mizan-scroll-box mizan-scroll-box--md overflow-x-auto"
            role="region"
            tabIndex={0}
            aria-label="Aylık finansal analiz tablosu"
          >
            <table className="analysis-table">
              <thead>
                <tr>
                  <th>Ay</th>
                  <th>Gelir</th>
                  <th>Net gider</th>
                  <th>Gelirden kalan</th>
                  <th>Ekstre gün kapsamı</th>
                </tr>
              </thead>
              <tbody>
                {report.monthly.map((row) => (
                  <tr key={row.month}>
                    <th>
                      {row.label}
                      <small>{coverageLabels[row.status]}</small>
                    </th>
                    <td className="num" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : row.hasIncome ? amount(row.income) : '—'}
                    </td>
                    <td className="num" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : row.hasSpendingEvidence ? amount(row.netSpend) : '—'}
                    </td>
                    <td
                      data-masked={privateMode ? 'true' : undefined}
                      className={`num font-semibold ${
                        row.hasIncome
                          ? row.recordedSurplus >= 0
                            ? 'text-positive'
                            : 'text-negative'
                          : ''
                      }`}
                    >
                      {privateMode ? '••••' : row.hasIncome ? amount(row.recordedSurplus) : '—'}
                    </td>
                    <td>
                      {row.coverageDays ? `${row.coverageDays} / ${row.elapsedDays} gün` : 'Bilinmiyor'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="analysis-caption">Henüz aylık kayıt yok.</p>
        )}
        <p className="analysis-caption">
          Ekstre gün kapsamı, yüklenen belgelerin tarih aralığıdır; tüm kartların veya tüm giderlerin eklendiğini kanıtlamaz. Kayıtsız aylar ortalamaya eklenmez.{' '}
          {report.excludedFutureTransactions > 0 &&
            'Gelecekteki plan kayıtları gerçekleşmiş harcama sayılmadı.'}
        </p>
      </Panel>
    </>
  )
}

export function AssetHistoryChart({
  report,
  privateMode = false,
}: {
  report: LongitudinalAnalysis
  privateMode?: boolean
}) {
  const gradId = useId().replace(/:/g, '')
  const history = report.assetHistory
  const latest = history[history.length - 1]
  const byMonth = new Map(history.map((row) => [row.month, row]))
  const points = history.length
    ? eachMonth(history[0].month, history[history.length - 1].month).map((month) => ({
        month,
        value: byMonth.get(month)?.totalMinor ?? null,
      }))
    : []

  return (
    <>
      <div className="analysis-history-heading">
        <h3>Aylık varlık değeri</h3>
        {latest?.deltaMinor !== null && latest?.deltaMinor !== undefined && (
          <span className="num" data-masked={privateMode ? 'true' : undefined}>
            {privateMode ? '•••• · ••%' : `${money2(latest.deltaMinor, { sign: true })} · ${pct(latest.deltaPct)}`}
          </span>
        )}
      </div>
      {history.length ? (
        <div
          className="analysis-chart"
          data-private={privateMode ? 'true' : undefined}
          role="img"
          aria-label={privateMode ? 'Kaydedilen aylık portföy değerleri, tutarlar gizli.' : 'Kaydedilen aylık portföy değerleri.'}
        >
          <ResponsiveContainer width="100%" height={210}>
            <ComposedChart data={points} margin={{ top: 14, right: 12, bottom: 0, left: -6 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="var(--gold)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="3 5" />
              <XAxis {...axis} dataKey="month" tickFormatter={shortMonth} minTickGap={28} />
              <YAxis {...axis} width={60} tickFormatter={(value) => (privateMode ? '••' : moneyCompact(value))} />
              <Tooltip content={<MoneyTooltip privateMode={privateMode} />} />
              <Area
                type="monotone"
                dataKey="value"
                name="Portföy değeri"
                stroke="var(--gold)"
                strokeWidth={2.4}
                fill={`url(#${gradId})`}
                dot={{ r: 3.5, fill: 'var(--gold)', stroke: 'var(--bg-raised)', strokeWidth: 1.5 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="analysis-placeholder">
          Henüz geçmiş değer yok. Varlıklarını güncellediğinde bu aydan itibaren kaydedilir; bildiğin eski ay toplamlarını da ekleyebilirsin.
        </p>
      )}
      {history.length > 0 && (
        <details className="analysis-history-data">
          <summary>
            Değer kayıtlarını gör <ChevronDown size={14} />
          </summary>
          <div className="analysis-table-scroll overflow-x-auto">
            <table className="analysis-table">
              <thead>
                <tr>
                  <th>Gözlem</th>
                  <th>Değer</th>
                  <th>Aylık fark</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((row) => (
                  <tr key={row.month}>
                    <th>
                      {fullDayLabel(row.day)}
                      <small>
                        {row.origin === 'manual' ? 'Kullanıcının eklediği toplam' : 'Miktar ve kur gözlemi'}
                      </small>
                    </th>
                    <td className="num" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : amount(row.totalMinor)}
                    </td>
                    <td className="num" data-masked={privateMode ? 'true' : undefined}>
                      {privateMode ? '••••' : row.deltaMinor === null ? '—' : money2(row.deltaMinor, { sign: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  )
}

export function AssetHistoryEditor({ onClose }: { onClose: () => void }) {
  const { profile, dispatch } = useFinancialData()
  const feedback = useFeedback()
  const currentMonth = assetValuationDay().slice(0, 7)
  const [month, setMonth] = useState(addMonths(currentMonth, -1))
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const parsed = value.trim() === '0' || /^0,0{1,2}$/.test(value.trim()) ? 0 : entryAmount(value)
  const existing = profile.assetValuations?.find((row) => row.day.slice(0, 7) === month)

  const save = () => {
    if (!/^(?:19\d{2}|[2-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(month) || month >= currentMonth || parsed === null) {
      setError('Geçmiş bir ay ve geçerli toplam gir. Örnek: 25.000,50')
      return
    }
    const day = month + '-' + String(daysInMonth(month)).padStart(2, '0')
    const snapshot = createManualAssetValuation(day, parsed)
    if (!snapshot) {
      setError('Değer kaydedilemedi. Ayı ve tutarı kontrol et.')
      return
    }
    dispatch({
      type: 'setProfile',
      profile: { assetValuations: upsertAssetValuation(profile.assetValuations ?? [], snapshot) },
    })
    feedback({ message: 'Geçmiş ayın varlık toplamı kaydedildi.' })
    onClose()
  }

  return (
    <FlowScreen
      open
      onClose={onClose}
      title="Geçmiş ayın varlık değeri"
      description="O ay sonunda sahip olduğun toplamın TL karşılığını gir. Bu bir gelir veya yatırım getirisi kaydı oluşturmaz."
      footer={
        <>
          <Button onClick={onClose}>Vazgeç</Button>
          <Button variant="primary" disabled={parsed === null} onClick={save}>
            Toplamı kaydet
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Ay">
          <TextInput
            type="month"
            min="1900-01"
            max={addMonths(currentMonth, -1)}
            value={month}
            onChange={(event) => {
              setMonth(event.target.value)
              setError('')
            }}
          />
        </Field>
        <Field
          label="Ay sonu toplam varlık değeri (₺)"
          hint={
            existing ? (
              <>
                Bu ayın kayıtlı değeri: <span className="num">{money2(existing.totalMinor)}</span>. Yeni tutar bu kaydın yerini alır.
              </>
            ) : (
              'Yalnızca bildiğin toplamı gir; geçmiş fiyatlar tahmin edilmez.'
            )
          }
        >
          <TextInput
            inputMode="decimal"
            placeholder="Örnek: 25.000,50"
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setError('')
            }}
          />
        </Field>
        {error && (
          <p role="alert" className="text-label text-negative">
            {error}
          </p>
        )}
      </div>
    </FlowScreen>
  )
}
