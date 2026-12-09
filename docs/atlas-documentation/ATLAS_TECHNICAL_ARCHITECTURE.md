# Atlas · Arquitectura técnica

Complemento del [dossier maestro](ATLAS_MASTER_DOSSIER.md), §10. Estado del 1/12/2026.

## 1. Visión general

```mermaid
flowchart LR
  subgraph Navegador["Navegador / PWA"]
    direction TB
    R[React 19 + Router] --> C[components/]
    C --> H[hooks/ orquestadores]
    H --> S[store/ Zustand]
    H --> F[features/ lógica pura]
    F --> U[utils/]
    S --> LS[(localStorage)]
    F --> IDB[(IndexedDB)]
    SW[Service worker<br/>Workbox] -.-> Cache[(Caché: app + teselas)]
  end
  F -->|HTTP limitado| OSM[Photon · Nominatim · Overpass]
  C -->|imágenes| T[Teselas OSM · Esri · OpenTopoMap]
  F -. opcional .-> SB[Supabase: Auth · PostgREST · Storage · Functions]
  SB -.-> ST[Stripe]
```

**Regla de capas:**

- `components/` no contiene lógica de negocio.
- `hooks/` conecta el estado con la lógica y no tiene interfaz.
- `features/` es TypeScript puro y probado.
- El GPS y el progreso de la navegación viven en un store que **nunca se guarda** en el navegador, así que una lectura del GPS no repinta los paneles.

## 2. Tecnologías y dependencias

### De ejecución (15)

| Paquete | Para qué |
|---|---|
| `react`, `react-dom` | Interfaz |
| Enrutador propio (`src/app/navigation.ts`, `Link.tsx`, `router.tsx`) | Rutas `/` y `/custom` con la API del historial; sustituye a `react-router` (29 KB comprimidos menos) |
| `zustand` | Estado global |
| `leaflet`, `react-leaflet` | Mapa |
| `lucide-react` | Iconos |
| `idb-keyval` | IndexedDB |
| `@supabase/supabase-js` | Nube (carga diferida: solo si se usa) |
| `@fontsource*` (6) | Inter, Orbitron, Press Start 2P, JetBrains Mono, Cinzel, Caveat |

### De desarrollo

- **Compilación:** vite, vite-plugin-pwa, @vitejs/plugin-react, @vitejs/plugin-basic-ssl, tailwindcss y @tailwindcss/vite, typescript.
- **Pruebas:** vitest, jsdom, @testing-library/*, @playwright/test.
- **Calidad:** oxlint.
- **Nube:** supabase (CLI).

### Edge Functions (Deno)

- `npm:@supabase/supabase-js@2.119.0`
- `npm:stripe@23.1.0`

## 3. Módulos principales

| Módulo | Archivos clave | Responsabilidad |
|---|---|---|
| Rutas | `features/routing/graph.ts`, `astar.ts`, `travelTime.ts`, `routeInstructions.ts`, `routeService.ts` | Grafo incremental, A\*, tiempos, instrucciones, descarga por celdas |
| Navegación | `features/navigation/` (progreso, cámara, rumbo, `liveTracking`, `pacenotes`, `telemetry`, `motion`) | Avance, desvíos, recálculo, cámara 3D, notas Rally, detección de conducción |
| Datos OSM | `features/osm/overpassService.ts`, `networkStore.ts`, `demoData.ts` | Consultas Overpass (espejos, reintentos, caché), red en memoria (tope de 50.000 vías) |
| Búsqueda | `features/search/`, `features/geocoding/` | Búsqueda combinada local más servidor; proveedores intercambiables (`GeocodingProvider`) |
| Mapa | `components/map/`, `features/map/` | Capas por tema, calles en canvas, etiquetas, marcadores, `NavigationCamera` |
| Temas | `features/themes/themes/*.ts`, `themeRegistry.ts`, `uiAccent.ts` | Un archivo por tema, validado por las pruebas |
| Rally | `hooks/useRallyRecorder.ts`, `features/rally/` | Grabación por bloques, estadísticas, Historial, GPX |
| Perfil y favoritos | `features/profile/`, `features/favorites/` | Validación y almacenamiento local |
| Nube | `features/cloud/` (`boot`, `auth`, `premium`, `privacy`, `sync/*`) | Cuenta, permisos, sincronización local-first |
| Servidor | `supabase/migrations/`, `supabase/functions/` | Esquema, RLS, Storage, auditoría, pagos |

## 4. Estado (Zustand)

| Store | Persistencia | Contenido |
|---|---|---|
| `useAppStore` | `localStorage` → `atlas-nav:prefs` (v1, validado por `sanitizePrefs`) | Tema, modo, ajustes, `navPrefs`, perfil, favoritos, historial, última vista; ruta y paradas (sin persistir) |
| `useNavStore` | Nunca | GPS, medición en vivo, avance, banderas de navegación |
| `useRallyStore` | No; el borrador va en IndexedDB | Sesión de grabación, informe abierto |
| `useCloudStore` | `atlas-cloud:prefs` (solo las preferencias de sincronización y una caché de permisos de ≤ 3 días) | Sesión, permisos, estado de la sincronización |

## 5. Hooks (orquestadores)

- `useGeolocation`: un único seguimiento compartido.
- `useRouteComputation`: calcula la ruta.
- `useNavigationRunner`: progreso, voz y desvíos.
- `useRoadAutoLoader`: carga de calles.
- `usePoiLoader`: puntos de interés.
- `useRallyRecorder`: grabación Rally.
- `useSearch`: búsqueda.
- `useSpanishPlaceNames`: nombres en español.
- `useNetworkKeepAreas`: liberar memoria.
- `useSettledMove`, `useMediaQuery`, `useUiTheme`, `useAvatar`.

## 6. Flujo de una ruta

```mermaid
sequenceDiagram
  participant U as Usuario
  participant P as RoutePanel
  participant RC as useRouteComputation
  participant RS as routeService
  participant OV as Overpass
  participant G as Grafo / A*
  U->>P: origen, paradas, destino
  P->>RC: cambian los puntos
  RC->>RS: calcular (modo, coste)
  RS->>OV: celdas que faltan (≤2 a la vez)
  OV-->>RS: vías OSM (caché 7 días)
  RS->>G: añadir vías (incremental), ajustar puntos
  G-->>RS: A* por tramos
  RS-->>RC: ruta (o provisional, o aproximada, o error tipado)
  RC-->>P: resumen + instrucciones + capa del mapa
```

## 7. Flujo de navegación y Rally

```mermaid
flowchart LR
  GPS[watchPosition] --> NS[useNavStore]
  NS --> CAM[NavigationCamera<br/>un bucle por fotograma]
  NS --> RUN[useNavigationRunner]
  RUN --> PROG[progreso + desvíos]
  PROG -->|fuera de ruta| RE[recálculo con rumbo]
  PROG --> HUD[NavigationHUD]
  PROG --> RALLY[RallyHUD<br/>pacenotes + telemetry]
  NS --> REC[useRallyRecorder<br/>solo GPS real] --> IDB[(IndexedDB por bloques)]
  REC -->|Finalizar| REP[tripStats → TripReport]
```

## 8. Sincronización (sin publicar)

```mermaid
flowchart LR
  CH[Cambio local] --> W[watchLocalChanges]
  W --> Q[(Cola en IndexedDB<br/>atlas-sync)]
  Q --> CT{¿Sesión, Premium,<br/>activada, sin navegar,<br/>con red?}
  CT -- no --> Q
  CT -- sí --> PUSH[Subida con versión]
  PUSH -->|conflicto 40001/23505| RES[Gana el cambio más reciente]
  PUSH --> PULL[Bajada desde el cursor<br/>incluye lápidas]
  PULL --> APPLY[Aplicar en local<br/>sin eco]
```

Detalle: [docs/cloud/ATLAS_SYNC.md](../cloud/ATLAS_SYNC.md).

## 9. APIs externas

| API | Métodos | Límites propios |
|---|---|---|
| Photon | GET `/api` | Antirrebote, mínimo 3 letras, caché |
| Nominatim | GET `/search`, `/reverse`, `/lookup` | ≤ 1 petición por segundo |
| Overpass | POST `/api/interpreter` | ≤ 2 simultáneas, 0,6 s entre inicios, espejos de uno en uno, respaldo a los 15 s, reintentos ante 429 y 5xx |
| Teselas | GET imágenes | Caché del service worker (14 días) |
| Supabase (opcional) | PostgREST, Auth, Storage, Functions | RLS, límites por usuario |
| Stripe (solo el servidor) | Checkout, Billing Portal, Subscriptions | *Timeout* de 10 s, 2 reintentos |

## 10. Compilación y despliegue

- **Compilación.** `npm run build` ejecuta `tsc -b` y `vite build`.
- **Paquetes separados:** react, router, leaflet, vendor y supabase. Este último no se precarga.
- **CSS** sin bloquear el pintado; la CSP se inyecta en el HTML compilado (`csp.config.ts`).
- **PWA.** Workbox precarga la app; las teselas se guardan primero en local y la librería de la nube solo para quien la usa.
- **CI.** `.github/workflows/security.yml` (secretos, configuración, lint, tipos, pruebas, auditoría, pgTAP, pentest, e2e) bloquea `deploy.yml`, que publica en GitHub Pages.

## 11. Rendimiento medido (del README)

| Medida | Valor |
|---|---|
| Añadir 100 vías al grafo | 2,4 ms (incremental) |
| Ajustar un punto a la calle | 0,04 ms (índice espacial) |
| A\* de 29,5 km en una ciudad sintética de 45.000 vías | ~20 ms |
| Estadísticas de 10 h de lecturas Rally | ~15 ms |
| Ruta Valencia → Buñol (40 km) con Overpass real saturado | 57–163 s (depende del servidor público) |
