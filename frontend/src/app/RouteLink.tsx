import type { ComponentPropsWithoutRef } from 'react'
import { routeHash, type ViewId } from './navigation'

interface RouteLinkProps extends Omit<ComponentPropsWithoutRef<'a'>, 'href' | 'onClick'> {
  view: ViewId
  routeId?: string
  onNavigate: (view: ViewId, id?: string) => void
}

export function RouteLink({ view, routeId, onNavigate, ...props }: RouteLinkProps) {
  return (
    <a
      {...props}
      href={routeHash(view, routeId)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        onNavigate(view, routeId)
      }}
    />
  )
}
