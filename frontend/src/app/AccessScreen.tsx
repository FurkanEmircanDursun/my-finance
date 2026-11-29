import { useId, type ReactNode, type Ref } from 'react'
import { Brand } from '../ui/Brand'
import './access.css'

export function AccessScreen({ title, children, headingRef, wide = false }: {
  title: string
  children: ReactNode
  headingRef?: Ref<HTMLHeadingElement>
  wide?: boolean
}) {
  const titleId = useId()
  return (
    <main className="access-screen">
      <section className={wide ? 'access-panel access-panel--wide' : 'access-panel'} aria-labelledby={titleId}>
        <header className="access-panel__header">
          <Brand size={36} />
          <h1 id={titleId} ref={headingRef} tabIndex={-1}>{title}</h1>
        </header>
        {children}
      </section>
    </main>
  )
}
