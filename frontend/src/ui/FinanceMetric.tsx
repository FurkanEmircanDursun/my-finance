import { type ReactNode } from 'react'
import { clsx } from 'clsx'
import './finance-metric.css'

export function FinanceMetric({ label, value, detail, onClick, className }: {
  label: ReactNode
  value: ReactNode
  detail: ReactNode
  onClick?: () => void
  className?: string
}) {
  const classes = clsx('finance-metric', className)
  const content = (
    <>
      <span className="finance-metric__label">{label}</span>
      <span className="finance-metric__value">{value}</span>
      <span className="finance-metric__detail">{detail}</span>
    </>
  )
  return onClick ? <button type="button" className={classes} onClick={onClick}>{content}</button>
    : <div className={classes}>{content}</div>
}
