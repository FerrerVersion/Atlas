import { LazyCustomMapPage } from '@/components/customMap/LazyCustomMapPage'
import { AppShell } from '@/components/layout/AppShell'
import { usePath } from './navigation'

/** Cualquier ruta desconocida abre el mapa. */
export function AppRoutes() {
  return usePath().toLowerCase() === '/custom' ? <LazyCustomMapPage /> : <AppShell />
}
