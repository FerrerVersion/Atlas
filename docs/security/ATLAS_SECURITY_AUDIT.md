# Atlas — Auditoría de seguridad

> **Alcance y límites.** Esta auditoría la ha hecho un asistente de IA sobre el código y la pila **local**:
>
> - Supabase CLI 3.4 en Docker;
> - un Stripe de pruebas validado por `stripe-mock`.
>
> **No** es una certificación, **no** sustituye a una auditoría humana independiente y **no** cubre:
>
> - el proyecto de Supabase alojado ni su configuración del panel;
> - Stripe real;
> - GitHub Pages en producción;
> - los navegadores de los usuarios.
>
> Que no se hayan encontrado vulnerabilidades críticas no significa que no existan.

Fecha: 1 de diciembre de 2026. Base: rama `main` (commit `177e067`) más los cambios de Atlas Cloud sin publicar. Actualizado el 9 de diciembre de 2026: M-7 verificado en GitHub (`main`, commit `84d20d7`).

## 1. Inventario

### Activos

| Activo | Dónde | Sensibilidad |
|---|---|---|
| Cuenta (correo, hash de contraseña, sesiones) | Supabase Auth | Alta |
| Sesión del navegador (access y refresh token) | `localStorage` → `atlas-cloud:auth` | Alta (quien la tenga actúa como el usuario) |
| Favoritos (lugares con coordenadas, a menudo «Casa» o «Trabajo») | dispositivo; `public.favorites` | Alta (revela domicilio y rutinas) |
| Recorridos Rally (trazados GPS, velocidades) | dispositivo; `rally_sessions`, `rally_speed_buckets`, Storage `tracks/` | Alta (ubicación y hábitos) |
| Perfil (nombre, foto) | dispositivo; `profiles`, Storage `avatars/` | Media |
| Ajustes | dispositivo; `user_settings` | Baja |
| Suscripción y cliente de Stripe | `billing.*`, Stripe | Alta (integridad del cobro) |
| Secretos (service_role, Stripe, webhook, reconciliación) | secretos de las Edge Functions | Crítica |
| Código y despliegue | GitHub, GitHub Actions, GitHub Pages | Alta (cadena de suministro) |

### Puntos de entrada

| Entrada | Autenticación | Notas |
|---|---|---|
| App web (GitHub Pages, estática) | — | Sin cabeceras HTTP configurables |
| PostgREST `/rest/v1` (tablas y RPC de `public`) | clave anon + JWT | RLS y GRANT |
| PostgREST con perfil `billing` | solo `service_role` | expuesto para las funciones |
| Auth `/auth/v1` | anon | registro, inicio de sesión, recuperación, refresco |
| Storage `/storage/v1` | JWT | buckets privados `tracks` y `avatars` |
| `create-checkout-session`, `create-customer-portal`, `get-entitlements`, `delete-account` | JWT de usuario confirmado | — |
| `sync-subscription` | JWT, o la cabecera `x-reconcile-secret` | — |
| `stripe-webhook` | firma de Stripe | sin JWT |
| Archivos que importa el usuario (foto, imagen y JSON de mapa propio) | local | se procesan en el navegador |
| Servicios de mapas (Overpass, Photon, Nominatim, teselas) | — | respuestas no confiables |

### Límites de confianza

1. Navegador ↔ Supabase: todo lo que envía el cliente es no confiable.
2. Supabase ↔ Stripe: solo es confiable lo firmado (webhook) o lo leído con la clave secreta.
3. Servicios de mapas → app: datos externos que se muestran.
4. Dispositivo compartido: varias personas con el mismo navegador.
5. CI/CD: dependencias npm y acciones de GitHub.

## 2. Controles verificados (funcionan)

Evidencia: pruebas que se ejecutan (ver ATLAS_PENTEST_REPORT.md).

- **RLS activo en todas las tablas de `public`.** Una prueba falla si alguna tabla no lo tiene.
- **`anon` sin ningún privilegio de tabla.**
  - El catálogo OpenAPI que ve `anon` está vacío (`/`).
  - GraphQL está desactivado.
  - No puede listar buckets.
  - Las rutas públicas de Storage devuelven 400.
- **El esquema `billing` no es accesible** para `anon` ni para `authenticated`: no tienen `USAGE` (error 42501 por SQL y por HTTP).
- **Las funciones `security definer`** tienen `search_path = ''` y el `EXECUTE` revocado a `anon`.
- **Sin SQL dinámico.**
  - Ninguna RPC concatena SQL.
  - Las Edge Functions solo usan el constructor de consultas de supabase-js, que va parametrizado.
- **Webhook:**
  - comprueba la firma sobre el cuerpo original, con una tolerancia de 300 s;
  - es idempotente por `event.id`;
  - lee la suscripción fresca de Stripe.
- **Ningún secreto** en los archivos versionables ni en el historial (42 commits).
  - El escáner se validó: detecta los valores de prueba locales, que están en archivos ignorados.
- **Sin `dangerouslySetInnerHTML`, `eval` ni `new Function`.**
  - El HTML de los marcadores de Leaflet escapa el texto del usuario (`escapeHtml`).
  - El único `innerHTML` lee iconos SVG generados por React a partir de componentes propios.
- **Archivos importados:**
  - el mapa propio solo acepta data URLs PNG, JPEG o WebP y valida el JSON;
  - la foto se vuelve a codificar en un canvas, lo que elimina el contenido original.
- **Datos locales y de la nube** se validan con saneadores antes de usarlos.
- **El service worker** no guarda en caché respuestas de Supabase ni de Stripe.

## 3. Hallazgos

Escala: **CRÍTICO** (explotable ya, impacto grave y masivo) · **ALTO** · **MEDIO** · **BAJO** · **INFORMATIVO**.

No se ha encontrado ningún hallazgo **CRÍTICO**. En la auditoría inicial: 3 altos, 9 medios, 8 bajos y 7 informativos. Durante el pentest aparecieron 2 medios más (M-10, M-11). En total, **29 hallazgos**.

### ALTO

#### H-1 · Se puede cambiar la contraseña con una sesión robada (y no hay MFA)

- **Qué ocurre.** `auth.email.secure_password_change = false`. Con cualquier access token válido se llama a `auth.updateUser({ password })` sin volver a autenticarse.
- **Explotación.** Basta un token robado (XSS, malware, un dispositivo prestado o desbloqueado): el atacante cambia la contraseña y se queda con la cuenta.
- **Consecuencias.** Toma de la cuenta, acceso a la ubicación de casa (favoritos) y a los trazados, y acceso al portal de Stripe.
- **Afectados.** Cualquier usuario con sesión.
- **Solución.**
  - Activar `secure_password_change`, que exige un inicio de sesión reciente o un código de reautenticación.
  - Ofrecer MFA TOTP opcional y exigir el nivel AAL2 en las operaciones sensibles si el usuario lo activó.
- **Verificación.** Una prueba que cambia la contraseña con una sesión antigua debe fallar.

#### H-2 · Eliminar la cuenta no exige una autenticación reciente en el servidor

- **Qué ocurre.** La función `delete-account` solo comprueba que el JWT es válido y que el cuerpo lleva `confirm: 'ELIMINAR'`. La petición de contraseña ocurre en el navegador, así que se puede saltar.
- **Explotación.** Con un token robado: `POST /functions/v1/delete-account {"confirm":"ELIMINAR"}`.
- **Consecuencias.** Borrado irreversible de la cuenta y de todos los datos en la nube, y cancelación de la suscripción.
- **Afectados.** Cualquier usuario con sesión.
- **Solución.**
  - Que el servidor exija un token emitido hace poco (`iat`, menos de 5 minutos, es decir, justo después de volver a introducir la contraseña).
  - Exigir `aal2` si el usuario tiene MFA.
- **Verificación.** Una petición con un token de más de 5 minutos → 401 `reauthentication_required`.

#### H-3 · Storage `tracks`: sin cuota de archivos ni nombres controlados

- **Qué ocurre.** Las políticas solo exigen la carpeta `<uid>/`. Un usuario Premium puede subir archivos ilimitados (10 MB cada uno), con cualquier nombre o subcarpeta y una extensión libre (`x.html` declarado como `application/json`). En `avatars` tampoco hay límite.
- **Explotación.** Un script con una suscripción de 3,99 € sube miles de archivos.
- **Consecuencias.** Coste de almacenamiento y de transferencia sin límite (un ataque económico) y espacio usado para alojar contenido ajeno.
- **Afectados.** El operador (coste); indirectamente, todos los usuarios.
- **Solución.**
  - Políticas con el nombre exacto: `tracks`: `<uid>/<uuid>.(json|gpx)`; `avatars`: `<uid>/avatar-<id>.(webp|jpg|png)`.
  - Cuota de objetos por usuario.
- **Verificación.** Las pruebas de subida con otro nombre, otra extensión, una subcarpeta y por encima de la cuota deben fallar.

### MEDIO

| ID | Hallazgo | Explotación y consecuencias | Solución | Verificación |
|---|---|---|---|---|
| M-1 | Sin protección contra el *clickjacking* ni CSP | GitHub Pages no permite cabeceras: otra web puede incrustar Atlas en un `<iframe>` y engañar al usuario para que pulse «Eliminar cuenta» o «Cerrar sesión». Sin CSP, un XSS futuro no tendría contención | CSP en `<meta>` (scripts solo propios; `connect-src` limitado a los servicios usados); detección de marco que bloquea la interfaz si la app está incrustada; documentar que `frame-ancestors` y `X-Frame-Options` necesitan un hosting con cabeceras | e2e: la app dentro de un iframe muestra el aviso y no la interfaz; un script inline inyectado no se ejecuta |
| M-2 | Cerrar sesión deja en el dispositivo los datos bajados de la nube | En un dispositivo compartido, la siguiente persona ve los favoritos (casa) y los recorridos del anterior | Opción explícita «Cerrar sesión y borrar los datos de este dispositivo» (local-first: por defecto no se borra nada sin preguntar); también se borra la cola de sincronización y la caché de permisos | e2e: tras esa opción no quedan favoritos, recorridos, foto ni cola |
| M-3 | Protección limitada frente a la fuerza bruta y el *credential stuffing* | Solo el límite por IP de Auth (30 cada 5 min); un ataque distribuido no lo nota. Correos de recuperación cada 1 s por usuario (`max_frequency`) | `max_frequency` de 60 s; retraso progresivo en el cliente tras fallos; CAPTCHA (Turnstile o hCaptcha) preparado y documentado (necesita una cuenta del proveedor) | prueba: dos correos seguidos → el segundo se rechaza; prueba unitaria del retraso |
| M-4 | MFA no disponible | Ver H-1 | TOTP opcional (Supabase Auth) | e2e: activar, iniciar sesión pidiendo el código, desactivar |
| M-5 | Privilegios `UPDATE` de tabla completos | Un usuario puede cambiar `id`, `created_at`, `client_id`… de sus propias filas, lo que rompe las referencias y la sincronización (solo lo suyo) | `GRANT UPDATE (columnas)` solo sobre las columnas editables | pgTAP: actualizar `id` o `created_at` → 42501 |
| M-6 | `avatar_path` y `track_path` no están ligados al dueño | Un usuario puede apuntar su fila a la ruta de otro usuario. Storage impide leerla, pero los metadatos mienten y una lógica futura podría confiar en ellos | `CHECK (split_part(path, '/', 1) = user_id::text)` | pgTAP: una ruta de otro usuario → 23514 |
| M-7 | La CI no tiene controles de seguridad | Solo ejecuta `npm test`; no hay lint, auditoría, escaneo de secretos, pruebas de RLS ni pruebas e2e | Un flujo de seguridad que bloquea la publicación | ejecución del flujo |
| M-8 | Sin monitorización ni alertas de seguridad | No se detectan ataques ni abusos | Tabla de eventos de seguridad (sin datos sensibles), registro desde las funciones y los triggers, vistas de detección y procedimiento de alertas | pruebas que generan eventos y los detectan |
| M-9 | Dependencias de compilación vulnerables | `cross-spawn` 7.0.6 (marcado *critical*: inyección de comandos **solo en Windows** con archivos `.bat`), `glob` y `minimatch` (DoS). Solo se usan al compilar (`vite-plugin-pwa`), nunca en el navegador | Forzar versiones corregidas compatibles (`overrides`), sin actualizar a lo loco | `npm audit` sin altas ni críticas; compilación y pruebas en verde |

### BAJO

| ID | Hallazgo | Solución |
|---|---|---|
| L-1 | Cliente de Stripe sin *timeout* explícito (80 s por defecto) | `timeout: 10 s` |
| L-2 | La app redirige a la URL que devuelve el servidor (Checkout o portal) solo comprobando `https://` | Lista de hosts permitidos (`checkout.stripe.com`, `billing.stripe.com`) |
| L-3 | El límite de frecuencia consulta y luego inserta: varias peticiones a la vez pueden superarlo por poco | Contar después de insertar (inserción atómica) |
| L-4 | El webhook lee el cuerpo entero antes de comprobar el tamaño | Comprobar `Content-Length` primero |
| L-5 | Los registros de error de las funciones incluyen `details` de PostgREST, que pueden llevar valores | Registrar solo el código y un mensaje genérico |
| L-6 | Acciones de GitHub fijadas por etiqueta, no por SHA | Fijar por SHA en el flujo de seguridad nuevo; documentar |
| L-7 | Sin límite de frecuencia en las escrituras directas a PostgREST (solo cuotas de volumen) | Documentado; las cuotas acotan el volumen. Revisar con datos reales de uso |
| L-8 | Si un evento de Stripe pertenece a otro usuario (`owner mismatch`), el webhook devuelve 500 y Stripe reintenta durante días | Registrarlo como incidente y marcar el evento como `failed` con 200 |

### INFORMATIVO

| ID | Nota |
|---|---|
| I-1 | La clave anon es pública por diseño: la seguridad descansa en RLS y GRANT. |
| I-2 | Los datos locales (IndexedDB y localStorage) no van cifrados; dependen de la seguridad del dispositivo. |
| I-3 | La exportación GPX se limita en el cliente (ver ATLAS_PREMIUM.md). |
| I-4 | `timingSafeEqual` revela la longitud del secreto (insignificante con secretos largos). |
| I-5 | La configuración local incluye URLs de redirección de `localhost`; producción debe tener solo la URL pública. |
| I-6 | La protección contra contraseñas filtradas (HIBP) requiere el plan Pro de Supabase. |
| I-7 | Un access token sigue valiendo hasta 1 h después de cerrar sesión o revocarla (JWT sin estado). |

## 4. Plan de corrección (por orden)

1. **Alto:** H-1, H-2, H-3.
2. **Base de datos y Auth:** M-5, M-6, M-3, M-4.
3. **Frontend y PWA:** M-1, M-2, L-2.
4. **API:** L-1, L-3, L-4, L-5, L-8.
5. **Monitorización:** M-8.
6. **Pentesting automatizado.**
7. **CI/CD:** M-7, M-9, L-6.

El estado de cada hallazgo tras corregirlo y volver a probarlo está en la sección 5.

### Hallazgos nuevos durante el pentest

| ID | Gravedad | Hallazgo |
|---|---|---|
| M-10 | MEDIO | **Enumeración de cuentas en el registro.** Supabase Auth (GoTrue 2.198) responde 422 `user_already_exists` a `POST /auth/v1/signup` con un correo existente y 200 con uno nuevo. El inicio de sesión y la recuperación no la revelan. No se puede cambiar por configuración. |
| M-11 | MEDIO | **Sin límite de intentos por cuenta.** En la pila local hubo 40 contraseñas incorrectas seguidas sin un solo 429: la CLI no aplica `sign_in_sign_ups`. Aunque en producción haya un límite por IP, un ataque distribuido no lo nota y GoTrue no bloquea por cuenta. |

## 5. Estado tras la corrección (todo vuelto a probar)

Leyenda:

- ✅ **corregido y verificado con una prueba automatizada**;
- 🟡 **mitigado** (queda un riesgo documentado);
- 🔧 **corregido, verificado solo por revisión**;
- ⏳ **abierto o pendiente de una acción externa**.

| ID | Estado | Qué se hizo | Evidencia |
|---|---|---|---|
| H-1 | ✅ | `require_current_password` y `secure_password_change`; MFA TOTP; RLS restrictiva AAL2 | pentest C: cambio con token robado rechazado; MFA aal1 sin datos |
| H-2 | ✅ | `requireRecentAuth`: contraseña de menos de 5 min (`amr`) y AAL2 si hay MFA | pentest C: token refrescado → 401 `reauthentication_required`; sin código → `mfa_required` |
| H-3 | ✅ | Storage: nombre exacto, extensión, sin subcarpetas, cuota por usuario (tracks 10.050, avatars 3) | pgTAP 05 (8 pruebas); pentest E |
| M-1 | 🟡 | CSP estricta en `<meta>`; la app no se muestra en iframes; política de Referer | e2e de seguridad (CSP, script inyectado, iframe); 0 violaciones. Residual: sin `frame-ancestors` ni `X-Frame-Options` mientras se use GitHub Pages |
| M-2 | ✅ | «Cerrar sesión y borrar los datos de este dispositivo» (borra y después cierra) | e2e de la nube |
| M-3 | 🟡 | 60 s entre correos; retraso progresivo en el cliente; bloqueo por cuenta (M-11) | pentest C. **Falta el CAPTCHA** (necesita una cuenta de Turnstile o hCaptcha) |
| M-4 | ✅ | MFA TOTP opcional en la interfaz y aplicado por RLS | pentest C; e2e MFA |
| M-5 | ✅ | `UPDATE` solo por columnas | pgTAP 05 (6 pruebas) |
| M-6 | ✅ | `CHECK` de que la ruta está en la carpeta del dueño | pgTAP 05; pentest A |
| M-7 | ✅ | Flujo `security.yml` (secretos, configuración, lint, tipos, unitarias, auditoría, compilación con CSP, linter de migraciones, pgTAP, integración, pentest, e2e) que bloquea `deploy.yml`; Dependabot | Ejecutado en GitHub: pasa entero en `main` y en los pull requests de Dependabot, y la publicación espera a que termine |
| M-8 | 🟡 | `audit.security_events` (sin datos sensibles), 8 reglas de detección, `raise_alerts` cada 10 min, retención | pentest G. **Falta conectar el aviso** (correo o Slack) en producción |
| M-9 | 🟡 | `cross-spawn` corregido a 7.1.2 (la crítica). Quedan 4 **moderadas** solo de compilación (`glob`, `minimatch` en `vite-plugin-pwa`); su arreglo es pasar a 1.1.0, un cambio incompatible | `npm audit`: 0 altas o críticas. **Excepción documentada; revisar cuando `vite-plugin-pwa` publique un arreglo** |
| M-10 | ⏳ | Interfaz neutra; bloqueo por cuenta; documentado | `it.fails` en el pentest. Solución: CAPTCHA, y comprobar el comportamiento del proyecto alojado |
| M-11 | ✅ local / ⏳ producción | Hook de verificación de contraseña: 5 fallos → bloqueo progresivo; evento y regla `credential_attack` | pentest C (bloqueo, contraseña correcta bloqueada, desbloqueo). **La disponibilidad del hook depende del plan de Supabase** |
| L-1 | 🔧 | Cliente de Stripe con `timeout` de 10 s | revisión de código |
| L-2 | ✅ | `isStripeUrl` (solo `checkout.stripe.com` y `billing.stripe.com`) | 10 pruebas unitarias |
| L-3 | ✅ | Límite de frecuencia: registrar y después contar | prueba de 429; sin prueba de concurrencia real |
| L-4 | ✅ | `Content-Length` antes de leer | pentest B (413) |
| L-5 | 🔧 | Registros sin `details` ni `hint` | revisión de código |
| L-6 | 🔧 | Acciones fijadas por SHA | revisión de los flujos |
| L-7 | ⏳ | Aceptado: las cuotas acotan el volumen | revisar con datos reales de uso |
| L-8 | ✅ | `OwnerMismatch` → evento crítico, 200, sin reasignar | prueba de pagos L-8 |
| I-1…I-7 | — | Informativos, documentados | — |

## 6. Informe ejecutivo

**Estado general.** No hay vulnerabilidades críticas conocidas abiertas, y las **altas encontradas (3) están corregidas y verificadas** con pruebas. Atlas **no** está «libre de vulnerabilidades» ni certificado. La postura de seguridad es razonable para un **lanzamiento en pruebas (staging)**. Para producción faltan las acciones externas listadas abajo.

| Indicador | Valor |
|---|---|
| Hallazgos | **29**: 0 críticos, 3 altos, 11 medios, 8 bajos, 7 informativos |
| Corregidos y verificados con pruebas | 14: H-1, H-2, H-3, M-2, M-4, M-5, M-6, M-7 (en GitHub), M-11 (en local), L-2, L-3, L-4, L-8, más M-1 mitigado con pruebas |
| Corregidos, verificados por revisión | 3: L-1, L-5, L-6 |
| Mitigados con riesgo residual | 4: M-1, M-3, M-8, M-9 |
| Abiertos o aceptados | 2: M-10, L-7 (más M-11 por confirmar en producción) |
| Pruebas | **735 superadas** (395 unitarias, 116 pgTAP, 104 de integración y pentest, 111 e2e de la app, 9 e2e de la nube) **+ 1 fallo esperado (M-10)**. 0 fallos inesperados en la ejecución final |

**Riesgos residuales principales:**

1. Enumeración de cuentas en el registro (M-10).
2. Sin CAPTCHA frente al *credential stuffing* distribuido (M-3).
3. Tokens de sesión en `localStorage`: un XSS futuro podría robarlos (mitigado por la CSP).
4. Sin cabeceras anti-framing reales en GitHub Pages.
5. Dependencias de compilación moderadas.
6. Controles de producción sin verificar (límites por IP, hook según el plan, CORS tras la pasarela, aviso de alertas, copias de seguridad).

**Acciones necesarias antes de producción:**

1. ~~Ejecutar el flujo «Seguridad» en GitHub y dejarlo en verde.~~ Hecho: pasa en `main` desde el 4/12/2026.
2. Configurar Supabase según ATLAS_SECURITY_CHECKLIST.md: hook o CAPTCHA, esquemas expuestos, MFA, SMTP, límites y aviso de alertas.
3. Repetir el pentest (`npm run test:cloud`, adaptado) contra **staging**.
4. Probar una restauración de la copia de seguridad.
5. Valorar un hosting con cabeceras (Cloudflare Pages o Netlify) para `frame-ancestors`, `X-Frame-Options` y la CSP por cabecera.
6. Encargar una **auditoría humana independiente** antes de crecer o de manejar volumen real de pagos.
