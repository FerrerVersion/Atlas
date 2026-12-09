import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { Link } from '@/app/Link'
import { appPath, navigate, usePath } from '@/app/navigation'

function Where() {
  return <p data-testid="path">{usePath()}</p>
}

describe('enrutador propio', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('normaliza la ruta: sin barra final y «/» si está vacía', () => {
    expect(appPath('/')).toBe('/')
    expect(appPath('')).toBe('/')
    expect(appPath('/custom')).toBe('/custom')
    expect(appPath('/custom/')).toBe('/custom')
  })

  it('un enlace navega sin recargar, y atrás vuelve a la ruta anterior', async () => {
    render(
      <>
        <Where />
        <Link to="/custom">Editor</Link>
      </>,
    )
    expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/)
    expect(screen.getByRole('link', { name: 'Editor' })).toHaveAttribute('href', '/custom')

    await userEvent.click(screen.getByRole('link', { name: 'Editor' }))
    expect(window.location.pathname).toBe('/custom')
    expect(screen.getByTestId('path')).toHaveTextContent('/custom')

    await act(async () => {
      window.history.back()
      await new Promise((r) => window.addEventListener('popstate', r, { once: true }))
    })
    expect(screen.getByTestId('path')).toHaveTextContent(/^\/$/)
  })

  it('navigate() cambia la ruta y avisa a los componentes', () => {
    render(<Where />)
    act(() => navigate('/custom'))
    expect(screen.getByTestId('path')).toHaveTextContent('/custom')
  })

  it('con Ctrl o Cmd el enlace no se intercepta (se abre como un enlace normal)', async () => {
    render(<Link to="/custom">Editor</Link>)
    const user = userEvent.setup()
    await user.keyboard('{Control>}')
    await user.click(screen.getByRole('link', { name: 'Editor' }))
    await user.keyboard('{/Control}')
    expect(window.location.pathname).toBe('/')
  })
})
