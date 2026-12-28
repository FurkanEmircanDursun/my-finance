import { ChevronRight, Sparkles } from 'lucide-react'
import { count, money2 } from '../core/money'
import { fullDayLabel } from '../core/date'
import type { ProgrammeRewards, RewardLine, RewardsReport } from '../analytics/rewards'
import { programmeWord } from '../analytics/rewards'

function Lines({
  title,
  sign,
  lines,
  privateMode = false,
}: {
  title: string
  sign: '+' | '−'
  lines: RewardLine[]
  privateMode?: boolean
}) {
  if (lines.length === 0) return null
  return (
    <div>
      <h4 className="mb-1.5 text-micro font-semibold text-faint">{title}</h4>
      <ul className="divide-y divide-line">
        {lines.map((line) => (
          <li key={line.label} className="flex min-h-[40px] items-baseline justify-between gap-3 py-1.5">
            <span className="min-w-0 text-body text-muted">
              {line.label}
              {line.count > 1 && <span className="ml-2 text-label text-faint">{count(line.count)} kez</span>}
            </span>
            <span className="num shrink-0 text-body font-semibold text-ink" data-masked={privateMode ? 'true' : undefined}>
              {privateMode ? '••••' : `${sign}${money2(line.amount)}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function RewardsCard({
  programme,
  privateMode = false,
}: {
  programme: ProgrammeRewards
  privateMode?: boolean
}) {
  const word = programmeWord(programme.programme)
  return (
    <section className="space-y-4 rounded-[var(--radius-lg)] border border-line bg-raised p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold">
          <Sparkles size={17} />
        </span>
        <div className="min-w-0">
          <h3 className="text-title font-semibold text-ink">
            {programme.bank} · {programme.programme}
          </h3>
          <p className="mt-0.5 text-label text-faint">
            {count(programme.statements)} ekstre
            {programme.balanceAsOf ? ` · bakiye ${fullDayLabel(programme.balanceAsOf)} itibarıyla` : ''}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-sunken">
        <Figure label="Kazanılan" value={privateMode ? '••••' : `+${money2(programme.earned)}`} tone="positive" masked={privateMode} />
        <Figure label="Harcanan" value={privateMode ? '••••' : `−${money2(programme.spent)}`} masked={privateMode} />
        <Figure
          label="Kalan"
          value={programme.balance === null ? '—' : privateMode ? '••••' : money2(programme.balance)}
          tone="gold"
          masked={privateMode}
        />
      </dl>

      <Lines title={`Nereden ${word} kazandın`} sign="+" lines={programme.earnedBy} privateMode={privateMode} />
      <Lines title={`${programme.programme} nasıl harcandı`} sign="−" lines={programme.spentOn} privateMode={privateMode} />
    </section>
  )
}

function Figure({
  label,
  value,
  tone,
  masked = false,
}: {
  label: string
  value: string
  tone?: 'positive' | 'gold'
  masked?: boolean
}) {
  return (
    <div className="px-3 py-2.5">
      <dt className="text-label text-muted">{label}</dt>
      <dd
        data-masked={masked ? 'true' : undefined}
        className={`num mt-1 break-words text-body font-semibold ${
          tone === 'positive' ? 'text-positive' : tone === 'gold' ? 'text-gold' : 'text-ink'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

export function RewardsSection({
  report,
  onOpen,
  privateMode = false,
}: {
  report: RewardsReport
  onOpen: () => void
  privateMode?: boolean
}) {
  if (report.programmes.length === 0) return null
  return (
    <ul className="-mx-2">
      {report.programmes.map((programme) => (
        <li key={`${programme.bank}|${programme.programme}`}>
          <button
            type="button"
            onClick={onOpen}
            className="flex min-h-[56px] w-full items-center gap-3 rounded-[var(--radius)] px-2 py-2.5 text-left transition-colors duration-200 hover:bg-hover"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-medium text-ink">
                {programme.bank} {programme.programme}
              </span>
              <span className="num mt-0.5 block text-label text-muted" data-masked={privateMode ? 'true' : undefined}>
                {privateMode
                  ? '•••• kazanıldı · •••• harcandı'
                  : `+${money2(programme.earned)} kazanıldı · −${money2(programme.spent)} harcandı`}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="num block text-body font-semibold text-gold" data-masked={privateMode ? 'true' : undefined}>
                {programme.balance === null ? '—' : privateMode ? '••••' : money2(programme.balance)}
              </span>
              <span className="block text-label text-faint">kalan</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-faint" />
          </button>
        </li>
      ))}
    </ul>
  )
}
