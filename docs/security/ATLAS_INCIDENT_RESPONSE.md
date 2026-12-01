# Atlas — Respuesta a incidentes

**Responsable:** el dueño del proyecto (FerrerVersion). Ten a mano los accesos a Supabase, Stripe y GitHub, cada uno con MFA activado.

## 0. Detección (de dónde llegan los avisos)

| Fuente | Qué mirar |
|---|---|
| `audit.alerts_raised` | `select * from audit.alerts_raised where acknowledged_at is null order by raised_at desc;` |
| Reglas en vivo | `select * from audit.open_alerts union all select * from audit.open_alerts_auth;` |
| Supabase Log Explorer (Auth) | inicios de sesión fallidos o 429 por IP: `select timestamp, metadata.status, metadata.path from auth_logs where metadata.status in (400, 429) and metadata.path like '%token%' order by timestamp desc limit 200` |
| Supabase Log Explorer (API) | accesos denegados repetidos: `select timestamp, event_message from edge_logs where response.status_code in (401, 403) order by timestamp desc limit 200` |
| Stripe | Developers → Webhooks → entregas fallidas; Radar (fraude) |
| GitHub | alertas de Dependabot y de *secret scanning*; fallos del flujo «Seguridad» |

**Para recibir avisos:**

1. Crea un *Database Webhook* en Supabase sobre `INSERT` en `audit.alerts_raised`.
2. Envíalo a un webhook de Slack, o a una Edge Function de correo con el secreto en Vault.
3. Las alertas con `severity = 'critical'` requieren actuar **en el día**.

Para marcar una alerta como revisada:

```sql
update audit.alerts_raised set acknowledged_at = now() where id = <id>;
```

## 1. Clasificar

| Nivel | Ejemplos | Plazo |
|---|---|---|
| **Crítico** | Clave secreta filtrada (service_role, Stripe, webhook); datos de un usuario visibles para otro; Premium concedido sin pago a escala; `billing_owner_mismatch` | Inmediato |
| **Alto** | Cuenta tomada; `credential_attack` sostenido; `mass_account_deletion` | Mismo día |
| **Medio** | Abuso de endpoints; firmas falsas en el webhook; fallos repetidos del webhook | 72 h |

## 2. Contener

### Clave filtrada: revocar y rotar YA, sin esperar a confirmar el uso

| Clave | Cómo rotar |
|---|---|
| `service_role` o clave secreta de Supabase | Dashboard → Settings → API → rotar (o *JWT signing keys* → nueva clave y revocar la anterior). Actualizar los secretos de las funciones y volver a desplegarlas |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys → *Roll key* (con expiración inmediata). `npx supabase secrets set STRIPE_SECRET_KEY=…` y volver a desplegar |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Webhooks → endpoint → *Roll secret*. Actualizar el secreto de la función |
| `RECONCILE_SECRET` | Generar uno nuevo, actualizarlo en la función y en el programador |
| Token de GitHub o de Actions | GitHub → Settings → Developer settings → revocar; revisar los *Actions secrets* |

Si la clave estuvo en git:

1. Rotarla es lo que importa: el historial ya puede estar copiado.
2. Después, limpiar el historial (`git filter-repo`) si se quiere.
3. Comprobar con `node scripts/security/scan-secrets.mjs --history`.

### Cuenta comprometida

1. Revocar todas las sesiones:
   ```sql
   delete from auth.sessions where user_id = '<uuid>';
   ```
   (Los refresh tokens se invalidan; los access tokens caducan en ≤ 1 h.)
2. Bloquear temporalmente: Dashboard → Authentication → Users → *Ban user*, o con la API de administración: `auth.admin.updateUserById(id, { ban_duration: '24h' })`.
3. Pedir al usuario que restablezca la contraseña y active MFA.
4. Revisar sus eventos:
   ```sql
   select * from audit.security_events where user_id = '<uuid>' order by at desc;
   ```

### Ataque de credenciales

1. Comprobar que el bloqueo por cuenta actúa:
   ```sql
   select * from audit.auth_failures order by locked_until desc nulls last;
   ```
2. Activar el CAPTCHA en Auth (Turnstile o hCaptcha; requiere una cuenta del proveedor) y bajar temporalmente `rate_limit.sign_in_sign_ups`.

### Fallo de RLS o fuga de datos

1. Mientras se corrige, retirar el permiso afectado:
   ```sql
   revoke select on public.<tabla> from authenticated;
   ```
   La app sigue funcionando en local.
2. Desplegar una migración con la corrección y una prueba pgTAP que reproduzca el fallo.

### Pagos

- Si Premium se concede sin pago o hay `owner_mismatch`:
  1. Revisar `billing.subscriptions` y `billing.billing_webhook_events`.
  2. Corregir a mano con `service_role`.
  3. Lanzar la reconciliación (`sync-subscription` con `x-reconcile-secret`).
- Si los webhooks fallan en masa:
  1. Stripe los reintenta durante 3 días.
  2. Arreglar el fallo y lanzar la reconciliación.

## 3. Erradicar y recuperar

- **Corregir la causa en el código.** Añadir la prueba que lo reproduce: pgTAP, pentest o e2e. El flujo «Seguridad» la vigila desde entonces.
- **Copias de seguridad.** Supabase hace copias diarias; con PITR (complemento de pago) se puede restaurar a un instante concreto.
  - Restaurar en un proyecto **nuevo**.
  - Comprobar los datos.
  - Migrar.
  - No sobrescribir el de producción sin revisarlo.
- **Datos locales.** Atlas es local-first: los dispositivos de los usuarios conservan sus datos. Tras restaurar la nube, la sincronización vuelve a subirlos si faltan (idempotente por `client_id`).

## 4. Comunicar

- **RGPD.** Una violación de seguridad de datos personales (ubicaciones y trazados lo son) se notifica a la **AEPD en 72 horas** desde que se conoce, salvo que sea improbable que suponga un riesgo. Se avisa **a los afectados sin dilación** si el riesgo es alto (art. 33 y 34).
- **Mensaje a los usuarios.** Qué ocurrió, qué datos, desde cuándo, qué se ha hecho y qué deben hacer (cambiar la contraseña, activar MFA). Sin minimizar ni especular.
- **Registro interno.** Cronología, causa raíz, acciones y lecciones aprendidas, aunque no haya que notificar.

## 5. Después

- Revisar las reglas de detección (¿se detectó a tiempo?).
- Repasar ATLAS_SECURITY_CHECKLIST.md.
- Programar una auditoría externa si el incidente fue crítico.
