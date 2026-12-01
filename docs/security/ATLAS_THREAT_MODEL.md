# Atlas — Modelo de amenazas

Método: STRIDE por límite de confianza, con OWASP Top 10 (2021) y ASVS 4.0 como lista de comprobación. El inventario de activos y de puntos de entrada está en ATLAS_SECURITY_AUDIT.md, §1.

## Actores

| Actor | Capacidad supuesta |
|---|---|
| Visitante anónimo | Usa la app y llama a la API con la clave anon (pública). |
| Usuario gratuito o Premium | Tiene su JWT y puede modificar el JavaScript o usar DevTools y llamadas HTTP directas. |
| Usuario malicioso con Premium | Lo mismo, pero con permiso de escritura en la nube. |
| Ladrón de sesión | Tiene un access o refresh token de otra persona (XSS, malware, dispositivo prestado). |
| Atacante de credenciales | Tiene listas de correos y contraseñas filtradas y botnets (IP distribuidas). |
| Web maliciosa | Puede incrustar Atlas en un `<iframe>` o enlazar a Atlas. |
| Falsificador de pagos | Envía peticiones al webhook simulando ser Stripe. |
| Dependencia comprometida | Paquete npm o acción de GitHub maliciosa. |
| Persona con acceso al dispositivo compartido | Abre el mismo navegador después del usuario. |

## Superficie y límites de confianza

```
 [Dispositivo del usuario]──(1)──►[GitHub Pages: HTML/JS estático + CSP]
          │  IndexedDB / localStorage (no cifrado; sesión, favoritos, trazados)
          │
          ├──(2) JWT ──► [Supabase: Kong ► PostgREST ► Postgres (RLS)] ◄── service_role ── [Edge Functions]
          │                         [Auth (GoTrue) + hook de bloqueo]                         │
          │                         [Storage (buckets privados)]                               │
          ├──(3) ─────────► [Edge Functions] ─────────(4) clave secreta ──────────────► [Stripe]
          │                                   ◄──────(5) webhook firmado ──────────────────┘
          └──(6) ─────────► [Overpass · Photon · Nominatim · teselas] (datos públicos, no confiables)

 [GitHub: código + Actions]──(7)──► compilación y publicación
```

## Amenazas y mitigaciones

| # | Amenaza (STRIDE / OWASP) | Límite | Mitigación implementada | Prueba | Riesgo residual |
|---|---|---|---|---|---|
| T1 | Un usuario lee o modifica datos ajenos (IDOR/BOLA · I/T · A01) | 2 | RLS en las 7 tablas; FKs compuestas; rutas de Storage atadas al dueño; `user_id` inmutable | pgTAP 02 y 05; pentest A | Bajo |
| T2 | Escalada a datos de facturación o auditoría (E · A01) | 2 | Esquemas `billing` y `audit` sin `USAGE` para los usuarios; funciones `definer` con `search_path` vacío | pentest A y B | Bajo |
| T3 | Activar Premium desde el cliente (T · A04) | 2, 3 | Los permisos solo se calculan en el servidor; RLS exige `cloud_sync`; la vuelta de Checkout no concede nada | pentest B; e2e Premium | Bajo; la exportación GPX se limita solo en el cliente (I-3) |
| T4 | Webhook falsificado o repetido (S · A08) | 5 | Firma HMAC con el cuerpo original y 300 s de tolerancia; idempotencia por `event.id`; lectura fresca de Stripe | pentest B; pruebas de pagos | Bajo |
| T5 | Suscripción asignada a otra cuenta (T) | 5 | No se reasigna nunca: se registra un incidente crítico y una alerta | prueba L-8 | Bajo |
| T6 | Toma de la cuenta con una sesión robada (S · A07) | 2 | Cambiar la contraseña exige la actual; borrar la cuenta exige una contraseña de menos de 5 min (`amr`) y AAL2; MFA opcional obligatorio en RLS; «cerrar sesión en todos los dispositivos» | pentest C | **Medio**: los tokens en `localStorage` son legibles si hubiera XSS (mitigado por la CSP); el access token vale hasta 1 h |
| T7 | Fuerza bruta o *credential stuffing* (S · A07) | 2 | Bloqueo progresivo **por cuenta** (hook), retraso en el cliente, mensajes iguales en el inicio de sesión, límite por IP de Supabase en producción | pentest C | **Medio**: sin CAPTCHA (M-3); el hook depende del plan de Supabase |
| T8 | Enumerar cuentas (I · A07) | 2 | Inicio de sesión y recuperación con respuestas idénticas; interfaz neutra | pentest C | **Medio, abierto (M-10)**: el registro de Supabase responde distinto |
| T9 | XSS (T/E · A03) | 1, 6 | Sin `dangerouslySetInnerHTML`, `eval` ni `new Function`; escape en el HTML de Leaflet; datos externos saneados; CSP `script-src 'self'` | e2e de seguridad; CSP en CI | Bajo |
| T10 | Clickjacking (T) | 1 | La app no se muestra dentro de iframes; CSP `frame-src 'none'` | e2e de seguridad | Bajo; `frame-ancestors` y `X-Frame-Options` no son posibles en GitHub Pages |
| T11 | CSRF | 2, 3 | La autenticación va por la cabecera `Authorization` (Bearer), no por cookies: un sitio ajeno no puede enviar el token. CORS limitado a Atlas | pentest F (sin token → 401) | Bajo |
| T12 | Inyección SQL (T · A03) | 2 | Solo consultas parametrizadas (PostgREST y supabase-js); sin SQL dinámico en las RPC; revisado en CI | pentest D; `check-config` | Bajo |
| T13 | SSRF (A10) | 3 | Ninguna función acepta URLs del cliente; las URLs de Stripe y de vuelta las fija el servidor | revisión de código | Bajo |
| T14 | Archivos maliciosos (T) | 2 | Buckets privados; tipos, tamaño, nombre y extensión exactos; cuota por usuario; sin SVG; la foto se recodifica | pentest E | Bajo: Storage no inspecciona el contenido (MIME falsificado), pero se sirve con el tipo declarado y solo al dueño |
| T15 | Abuso de recursos o DoS económico (D) | 2, 3 | Cuotas de filas y de archivos; límites de frecuencia en las funciones; tamaño máximo de cuerpos; *timeouts* hacia Stripe | pentest F | **Medio**: sin límite por minuto en las escrituras directas (L-7); el DDoS volumétrico depende de Supabase y GitHub |
| T16 | Datos en un dispositivo compartido (I) | dispositivo | «Cerrar sesión y borrar los datos de este dispositivo» | e2e de seguridad | Medio: depende de que el usuario lo use |
| T17 | Secretos filtrados (I · A02) | 7 | Secretos solo en el servidor; escáner de archivos e historial en CI; `.gitignore` | `scan-secrets` | Bajo |
| T18 | Cadena de suministro (T · A06/A08) | 7 | `npm audit` bloquea altas y críticas; acciones fijadas por SHA; Dependabot | CI | Medio: inherente al ecosistema npm |
| T19 | Repudio o falta de visibilidad (R · A09) | — | `audit.security_events` sin datos sensibles; reglas de detección; alertas cada 10 min | pentest G | Medio: el canal de aviso (correo o Slack) está por configurar |
| T20 | Datos de mapas manipulados (T) | 6 | Validación de las respuestas de Overpass, Photon y Nominatim antes de usarlas; texto escapado | pruebas existentes | Bajo |

## Fuera de alcance

- La seguridad del sistema operativo del usuario.
- Navegadores sin soporte de CSP.
- La infraestructura de Supabase, Stripe y GitHub (confianza en el proveedor).
- Los ataques físicos.
