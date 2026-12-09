# Atlas · Hoja de ruta

Estado del 9/12/2026 (la primera versión es del 1/12/2026). Se separan las **mejoras confirmadas** (anotadas en el proyecto: README, documentación de la nube y de seguridad, código marcado como «próximamente») de las **ideas y recomendaciones** de este análisis, que no se han decidido.

## Hecho desde la versión anterior

| Tarea | Resultado |
|---|---|
| Subir el código de Atlas Cloud (cuenta, sincronización, Premium y GPX) | En `main`. La web publicada **todavía no** lo activa: falta conectar un proyecto de Supabase (ver «Corto plazo») |
| Primera ejecución del flujo «Seguridad» en GitHub (M-7) | Pasa entero en `main`: secretos y configuración, base de datos con pentest, y e2e. Bloquea la publicación si falla |
| Actualizaciones de Dependabot | Fusionadas: `actions/checkout` 7, `actions/setup-node` 7, `actions/upload-pages-artifact` 5, `actions/deploy-pages` 5, `jsdom` 31 y el grupo de dependencias menores. `@types/node` 26 se ignora a propósito |
| Escrituras en el navegador durante la navegación | Corregido: con la navegación siguiendo al vehículo ya no se guarda la vista del mapa (en equipos lentos se escribía en pleno trayecto) |

## Corto plazo (próximas semanas)

### Confirmado

| Tarea | Origen | Depende de |
|---|---|---|
| Crear el proyecto de Supabase (región UE) y aplicar las migraciones | ATLAS_DEPLOYMENT.md | Cuenta de Supabase |
| Activar la nube en la web: variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y precios en GitHub | `deploy.yml` (ya las lee) | Proyecto de Supabase |
| Stripe en **modo prueba** (productos, precios, webhook, portal) | ATLAS_DEPLOYMENT.md | Cuenta de Stripe |
| CAPTCHA en Auth (M-3, M-10) | Auditoría | Cuenta de Turnstile o hCaptcha |
| Conectar las alertas de seguridad (correo o Slack) | ATLAS_INCIDENT_RESPONSE.md | Proyecto en producción |
| Textos legales (privacidad, condiciones, desistimiento) | ATLAS_DEPLOYMENT.md | Decisión del responsable |

### Recomendado por este análisis

- Probar la navegación, la voz y el Modo Rally **en un coche real**: hoy solo se han probado con GPS simulado.
- Actualizar el texto de «Acerca de Atlas», que dice «sin cuentas ni servidor propio», cuando se active la nube.
- Refrescar «Perfil en la nube» después de cada sincronización.

## Medio plazo (meses)

### Confirmado (README, «Próximas mejoras»)

- Restricciones de giro (`turn restrictions`).
- Perfil de bicicleta.
- Superponer los mapas personalizados calibrados sobre el mapa real.
- Importar archivos `.osm` y `.pbf` y GeoJSON arbitrarios.

### Confirmado como «próximamente» en Premium (sin diseño ni código)

- Rally Pro.
- Análisis avanzado.
- Mapas avanzados.
- Planificación avanzada de rutas.

### Recomendado

- Decidir el futuro de **Vehículos**: hoy solo existe la tabla en la base de datos.
- Hosting con cabeceras HTTP (Cloudflare Pages o Netlify) para la CSP por cabecera, `frame-ancestors` y `X-Frame-Options`.
- Auditoría de seguridad **humana e independiente** antes de crecer.
- Revisar las 4 vulnerabilidades **moderadas** de compilación (`glob`, `minimatch` vía `vite-plugin-pwa`) cuando haya un arreglo compatible (M-9).

## Largo plazo

### Confirmado como evaluado (README)

- Teselas vectoriales (MapLibre): colores exactos y textos del mapa base que no giran.
- Web Worker para el motor si se calculan rutas sobre zonas mucho mayores (evaluado: hoy no compensa).

### Ideas, sin decidir

- Motor de rutas u Overpass propios, para no depender de los servidores públicos saturados (el README lo indica como «solución de fondo»).
- Datos de elevación, para tiempos en puertos y notas de rasante en el Modo Rally.
- Que la voz lea las notas Rally.
- Traducción de la interfaz a otros idiomas (hoy solo está en español).

## Descartado

- **CarPlay.** Necesitaría una app nativa de iOS, el permiso de navegación de Apple y una interfaz con sus plantillas. El responsable decidió no hacerlo (9/12/2026).
