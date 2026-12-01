# Atlas Cloud — Sincronización local-first

## Qué se sincroniza

| Tipo | Local | Nube | Cuándo se detecta un cambio |
|---|---|---|---|
| Favoritos | `atlas-nav:prefs` → `favorites` | `public.favorites` | al crear, editar o borrar en el store |
| Recorridos Rally | IndexedDB `atlas-rally/trips` | resumen en `rally_sessions` y `rally_speed_buckets`; trazado completo en Storage `tracks/<uid>/<uuid>.json` | al guardar, renombrar o borrar (eventos de `tripStore`) |
| Ajustes | tema, modo, noche automática, etiquetas, carga de carreteras, `navPrefs` y visibilidad de favoritos | `user_settings.settings` | cambio real del contenido, agrupado durante 1,5 s |
| Perfil | nombre y foto | `profiles` y Storage `avatars/` | cambio de nombre o de foto |

Lo que es de cada dispositivo **no** se sincroniza: historial de búsquedas, última vista del mapa, caché de mapas y mapas personalizados.

## Diseño

1. **Cola (outbox) en IndexedDB** (`atlas-sync/state`, una entrada por usuario).
   - Cada cambio local deja una operación `{ key, op, at }`.
   - El último cambio de una misma entidad sustituye al anterior.
   - Sobrevive a cierres de la app y a días sin conexión.
2. **Referencias por entidad:** la última `version` conocida en la nube, el momento del cambio (`localAt`) y, en los recorridos, el UUID estable del archivo.
3. **Subida (push).** Por orden y con concurrencia optimista:
   - con referencia: `update … where version = v`;
   - sin referencia: `insert`. Si ya existe (23505), es un conflicto que se resuelve.
   - Recorridos:
     1. se guarda el UUID del archivo **antes** de subirlo, para que un reintento sobrescriba el mismo archivo;
     2. se sube el archivo;
     3. `save_rally_session` guarda el resumen y el perfil en una transacción.
4. **Bajada (pull).**
   - Filas con `updated_at` posterior al cursor, menos 5 s de solape. La aplicación es idempotente gracias a la versión.
   - Se pagina de 500 en 500.
   - Lo que ya se conoce (misma versión) se ignora: sin ecos.
   - Lo que tiene un cambio local pendiente lo resuelve la subida.
   - Los recorridos nuevos descargan su archivo y se validan con `sanitizeTrip`.
5. **Lápidas.** Un borrado local se sube como `deleted_at` (y el archivo del trazado se borra). Los demás dispositivos lo aplican al bajar. La purga definitiva llega a los 30 días.
6. **Sin ecos.** Lo que llega de la nube se aplica marcado como remoto y no vuelve a la cola.

## Conflictos

Política: **gana el último cambio hecho en un dispositivo**, por la hora del cambio, no por la de subida. Si empatan, gana la nube.

| Caso | Resultado |
|---|---|
| Mismo favorito editado en A y en B sin conexión | Se queda la edición más reciente; el otro dispositivo la recibe. Se avisa en «Sincronización». |
| Borrado en A, editado después en B | Se conserva la edición de B; se avisa. |
| Editado en A, borrado después en B | Se borra. |
| Recorrido renombrado en dos sitios | Se queda el último nombre. El trazado no cambia nunca. |
| Ajustes cambiados en dos sitios | Se quedan los más recientes y se aplican a todos. |
| Primer dispositivo nuevo con ajustes locales más recientes que la nube | Se suben los locales. |

Los avisos se muestran (no se esconden) en la sección Sincronización.

## Cuándo se sincroniza

Solo si se cumple todo esto:

- hay sesión con el correo confirmado;
- el usuario **activó** la sincronización;
- el servidor dice que tiene `cloud_sync`.

Momentos:

- al activarla;
- al abrir la app;
- al volver a ella;
- al recuperar la conexión;
- 3 s después de un cambio;
- cada 5 minutos;
- con «Sincronizar ahora».

Además:

- **Nunca durante una navegación ni con un recorrido Rally grabando.** Se espera y, al terminar, se sincroniza enseguida. Hay una prueba e2e de esto.
- **Nunca por cada lectura del GPS.** Un recorrido se sube una vez, cuando el usuario lo guarda.
- **Sin conexión**, los cambios esperan en la cola. Si hay errores de red o del servidor, se reintenta con espera creciente (5 s, 10 s, … hasta 5 min).
- **Sin Premium** (el servidor rechaza con 42501), la sincronización se pausa con un mensaje. La cola se conserva y los permisos se revalidan.
- Los **datos inválidos para la nube** (raro: la app ya los valida) no se reintentan para siempre. Se conservan en el dispositivo y se avisa.

## Primera subida (migración)

1. «Activar sincronización» muestra qué hay en el dispositivo: número de favoritos y de recorridos, tamaño, ajustes y perfil. El usuario elige qué tipos subir.
2. Se registra el consentimiento con fecha (en los metadatos del usuario y en `profiles`).
3. `reconcileLocal()` encola todo lo que la nube no tiene o tiene más antiguo.
4. La subida es **idempotente** (por `client_id`): repetirla o reinstalar la app no duplica nada. Hay una prueba de esto.
5. «Comprobar la nube» verifica, id por id, que cada favorito y cada recorrido local está en la nube.
6. **Nada local se borra ni se sustituye.** Si la nube ya tenía datos de otro dispositivo, se combinan.

## Desactivar

Apaga la sincronización en este dispositivo. No borra nada, ni aquí ni en la nube, y lo pendiente se conserva. Al reactivarla, se pone al día con todo lo que cambió mientras estaba apagada.

## Límites conocidos

- Un dispositivo que pase **más de 30 días** sin sincronizar puede conservar en local elementos que se borraron en otro sitio, porque la lápida ya se purgó. No los vuelve a subir salvo que los edite.
- El historial local guarda como máximo 300 recorridos (límite previo de Atlas). La nube admite 10.000.
- Un trazado de más de 10 MB no se sube: se conserva en el dispositivo y se avisa.
- La hora del cambio viene del reloj del dispositivo. Con un reloj muy desajustado, la regla «gana el último» puede elegir mal.
