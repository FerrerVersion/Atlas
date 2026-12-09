import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import { hrefFor, navigate } from './navigation'

/** Enlace interno: navega sin recargar; con Ctrl, Cmd, Mayús o botón central se comporta como un enlace normal. */
export function Link({ to, onClick, ...props }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { to: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(to)
  }
  return <a href={hrefFor(to)} onClick={handle} {...props} />
}
