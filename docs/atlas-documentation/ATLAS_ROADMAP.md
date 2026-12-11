# Atlas · Hoja de ruta

Estado del 11/12/2026 (la primera versión es del 1/12/2026). Se separan las **mejoras confirmadas** (anotadas en el proyecto: README y código marcado como «próximamente») de las **ideas y recomendaciones** de este análisis, que no se han decidido.

## Hecho desde la versión anterior

| Tarea | Resultado |
|---|---|
| Retirar Atlas Cloud (cuenta, sincronización y Premium con Supabase y Stripe) | Eliminado el 11/12/2026: Atlas sigue sin cuentas ni servidor propio. «Exportar GPX» queda gratis para todos |
| Flujo «Seguridad» en GitHub | Pasa entero en `main`: secretos, configuración, código, dependencias, CSP y e2e. Bloquea la publicación si falla |
| Actualizaciones de Dependabot | Fusionadas: `actions/checkout` 7, `actions/setup-node` 7, `actions/upload-pages-artifact` 5, `actions/deploy-pages` 5, `jsdom` 31 y el grupo de dependencias menores. `@types/node` 26 se ignora a propósito |
| Escrituras en el navegador durante la navegación | Corregido: con la navegación siguiendo al vehículo ya no se guarda la vista del mapa (en equipos lentos se escribía en pleno trayecto) |

## Corto plazo (próximas semanas)

### Recomendado por este análisis

- Probar la navegación, la voz y el Modo Rally **en un coche real**: hoy solo se han probado con GPS simulado.

## Medio plazo (meses)

### Confirmado (README, «Próximas mejoras»)

- Restricciones de giro (`turn restrictions`).
- Perfil de bicicleta.
- Superponer los mapas personalizados calibrados sobre el mapa real.
- Importar archivos `.osm` y `.pbf` y GeoJSON arbitrarios.

### Recomendado

- Hosting con cabeceras HTTP (Cloudflare Pages o Netlify) para la CSP por cabecera, `frame-ancestors` y `X-Frame-Options`.
- Auditoría de seguridad **humana e independiente** antes de crecer.
- Revisar las vulnerabilidades **moderadas** de compilación (`glob`, `minimatch` vía `vite-plugin-pwa`) cuando haya un arreglo compatible.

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

- **Atlas Cloud y Premium** (cuentas, sincronización y pagos). El responsable decidió retirarlo antes de activarlo (11/12/2026).
- **CarPlay.** Necesitaría una app nativa de iOS, el permiso de navegación de Apple y una interfaz con sus plantillas. El responsable decidió no hacerlo (9/12/2026).
