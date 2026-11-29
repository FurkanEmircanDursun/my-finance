import { useMemo } from 'react'
import { ArrowRight, Plus, X } from 'lucide-react'
import { RouteLink } from '../app/RouteLink'
import type { ViewId } from '../app/navigation'
import { useSheets } from '../app/sheets'
import { effectiveDate } from '../domain/types'
import { hapticTap } from '../platform/haptics'
import { MoneyValue } from '../ui/MoneyValue'
import { Meter } from '../ui/primitives'
import { TransactionItem } from '../ui/TransactionItem'
import { useOverviewPeriod } from './useOverviewModel'
import './cockpit.css'

export function Cockpit({ onNavigate, privateMode }: {
  onNavigate: (view: ViewId, id?: string) => void
  privateMode: boolean
}) {
  const { openEntry, openIncomeEntry } = useSheets()
  const { demo, setDemo, income, spend, period, rows, month, scopedBudget, limit } = useOverviewPeriod()
  const recent = useMemo(() => rows
    .filter((row) => row.kind !== 'payment')
    .sort((a, b) => effectiveDate(b).localeCompare(effectiveDate(a)))
    .slice(0, 4), [rows])
  const addTransaction = () => {
    hapticTap()
    openEntry()
  }

  return (
    <div className="cockpit">
      <header className="cockpit-heading">
        <h1>Kokpit</h1>
        {(recent.length > 0 || demo) && (
          <button type="button" className="primary-button" onClick={addTransaction}>
            <Plus size={17} aria-hidden="true" /> İşlem ekle
          </button>
        )}
      </header>

      {demo && (
        <div className="cockpit-demo">
          <p>Örnek bütçe. Bu kayıtlar hesabına yazılmaz.</p>
          <button type="button" className="toolbar-icon" aria-label="Örnek bütçeyi kapat" onClick={() => setDemo(false)}>
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      )}

      <section className="cockpit-balance" aria-label={`${period} özeti`}>
        <div className="cockpit-balance__lead">
          <span className="cockpit-balance__period">{period}</span>
          <h2>{income > 0 ? 'Gelirden kalan' : 'Net harcama'}</h2>
          <Figure value={income > 0 ? income - spend : spend} privateMode={privateMode} prominent />
        </div>
        <dl className="cockpit-balance__figures">
          {income > 0 && (
            <div>
              <dt>Net harcama</dt>
              <dd><Figure value={spend} privateMode={privateMode} /></dd>
            </div>
          )}
          <div>
            <dt>Gelir</dt>
            <dd>
              {income > 0 ? <Figure value={income} privateMode={privateMode} /> : (
                <button type="button" className="text-button" onClick={openIncomeEntry}>
                  <Plus size={16} aria-hidden="true" /> Gelir ekle
                </button>
              )}
            </dd>
          </div>
        </dl>
        <RouteLink view="overview-detail" onNavigate={onNavigate} className="cockpit-balance__link">
          Ay analizini aç <ArrowRight size={17} aria-hidden="true" />
        </RouteLink>
      </section>

      <div className="cockpit-lower">
        <section className="cockpit-activity" aria-label="Son işlemler">
          <div className="workspace-section-heading">
            <h2>Son işlemler</h2>
            {recent.length > 0 && !demo && (
              <RouteLink view="transactions" onNavigate={onNavigate} className="text-button">
                Tüm işlemler <ArrowRight size={15} aria-hidden="true" />
              </RouteLink>
            )}
          </div>
          {recent.length > 0 ? (
            <ul className="cockpit-activity__list">
              {recent.map((transaction) => (
                <li key={transaction.id}>
                  <TransactionItem transaction={transaction} hideAmount={privateMode} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="cockpit-empty">
              <p>Bu dönem için işlem kaydı yok.</p>
              <button type="button" className="primary-button" onClick={addTransaction}>
                <Plus size={17} aria-hidden="true" /> İşlem ekle
              </button>
            </div>
          )}
        </section>

        <section className="cockpit-budget" aria-label="Harcama limiti">
          <div className="workspace-section-heading"><h2>Harcama limiti</h2></div>
          {limit > 0 ? (
            <>
              <Figure value={limit - spend} privateMode={privateMode} />
              <p>{limit < spend ? 'Aylık limitin üzerindesin.' : 'Aylık limitten kalan'}</p>
              {!privateMode && (
                <Meter value={spend} max={limit} tone={spend > limit ? 'negative' : 'positive'} />
              )}
            </>
          ) : (
            <p>{scopedBudget ? 'Aylık limitini Plan’da belirleyebilirsin.' : month === 'all' ? 'Limit durumunu görmek için bir ay seç.' : 'Limit durumunu görmek için dönem filtrelerini temizle.'}</p>
          )}
          {!demo && (
            <RouteLink view="future" routeId="budget" onNavigate={onNavigate} className="text-button">
              Bütçeyi aç <ArrowRight size={15} aria-hidden="true" />
            </RouteLink>
          )}
        </section>
      </div>
    </div>
  )
}

function Figure({ value, privateMode, prominent }: { value: number; privateMode: boolean; prominent?: boolean }) {
  const className = prominent ? 'cockpit-amount cockpit-amount--lead' : 'cockpit-amount'
  return privateMode ? (
    <span className={className}>
      <span aria-hidden="true">••••</span><span className="sr-only">Tutar gizli</span>
    </span>
  ) : <MoneyValue className={className} value={value} duration={0} />
}
