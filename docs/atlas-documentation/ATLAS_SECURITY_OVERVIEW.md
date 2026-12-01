# Atlas · Resumen de seguridad y privacidad

Resumen para lectores no especialistas. La documentación completa está en [docs/security/](../security/):

- [auditoría](../security/ATLAS_SECURITY_AUDIT.md)
- [modelo de amenazas](../security/ATLAS_THREAT_MODEL.md)
- [arquitectura](../security/ATLAS_SECURITY_ARCHITECTURE.md)
- [pentest](../security/ATLAS_PENTEST_REPORT.md)
- [respuesta a incidentes](../security/ATLAS_INCIDENT_RESPONSE.md)
- [lista de comprobación](../security/ATLAS_SECURITY_CHECKLIST.md)

> **Advertencia.** Ni este resumen ni las auditorías certifican que Atlas sea seguro. La auditoría y el pentest los hizo un asistente de IA con pruebas automatizadas contra un entorno local. Falta una auditoría humana independiente y verificar la configuración de producción.

## 1. Lo que ocurre hoy (versión publicada, sin cuenta)

| Tema | Situación |
|---|---|
| Ubicación | Solo se pide al pulsar «Mi ubicación», usarla como origen o «Iniciar». Se procesa en el dispositivo y **nunca se envía a servidores de Atlas** (no hay servidores de Atlas) |
| Datos personales | Favoritos, recorridos, perfil y foto, solo en el dispositivo (localStorage e IndexedDB, **sin cifrar**). Quien use el mismo navegador puede verlos |
| Terceros | Al ver el mapa y buscar, el navegador pide teselas y datos a OpenStreetMap, Esri, OpenTopoMap, Photon, Nominatim y Overpass: esos servicios ven la zona consultada y la IP, como en cualquier mapa web |
| Telemetría | Ninguna: Atlas no envía estadísticas de uso |
| Código | Sin HTML dinámico de terceros; los nombres se escapan; los archivos importados se validan |

## 2. Atlas Cloud (implementado, sin publicar)

| Control | Qué protege |
|---|---|
| Correo confirmado, contraseña de 10 caracteres o más con letras y dígitos | Cuentas falsas o débiles |
| Bloqueo progresivo tras 5 contraseñas incorrectas | Fuerza bruta contra una cuenta |
| Verificación en dos pasos (TOTP) **aplicada por la base de datos** | Contraseñas robadas |
| La contraseña actual es necesaria para cambiarla; eliminar la cuenta exige haberla introducido hace menos de 5 min | Sesiones robadas |
| RLS en todas las tablas y permisos por columna | Que un usuario vea o cambie datos de otro |
| Archivos privados por usuario, con nombre, tipo, tamaño y cantidad controlados | Acceso a archivos ajenos y abuso del almacenamiento |
| Premium solo por el webhook firmado de Stripe | Activar Premium desde el navegador |
| CSP estricta y protección contra la incrustación en otras webs | Inyección de scripts y *clickjacking* |
| «Cerrar sesión y borrar los datos de este dispositivo» | Dispositivos compartidos |
| Registro de eventos de seguridad sin datos sensibles, con alertas | Detectar ataques |
| Escáner de secretos, auditoría de dependencias y pruebas de seguridad en CI | Fugas y regresiones |

## 3. Resultados verificados

- **Hallazgos:** 29 (0 críticos, 3 altos, 11 medios, 8 bajos, 7 informativos).
- **Los 3 altos** están corregidos y comprobados con pruebas.
- **Pruebas:** 735 superadas (pgTAP, integración, pentest, unitarias y e2e) y 1 fallo esperado, documentado (M-10).

## 4. Riesgos que siguen abiertos

1. El registro de Supabase revela si un correo ya tiene cuenta (M-10).
2. Sin CAPTCHA frente a ataques distribuidos de credenciales.
3. La sesión se guarda en el navegador: un fallo de seguridad futuro en la página podría exponerla (lo mitiga la CSP).
4. GitHub Pages no permite las cabeceras anti-incrustación reales (lo cubre la protección en JavaScript).
5. Los datos locales no van cifrados.
6. Producción sin verificar: límites, *hook* según el plan, CORS, avisos y copias de seguridad.

## 5. Recomendaciones de uso seguro

Estas recomendaciones están también en el manual:

- Configura la ruta **antes** de arrancar y no manipules el teléfono mientras conduces.
- Usa una contraseña única y activa la verificación en dos pasos si usas la cuenta.
- En dispositivos compartidos, usa «Cerrar sesión y borrar los datos de este dispositivo».
- Atlas no sustituye a la señalización ni al criterio del conductor.
