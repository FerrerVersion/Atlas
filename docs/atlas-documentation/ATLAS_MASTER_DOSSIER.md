# Atlas · Dossier maestro

> Referencia central del proyecto Atlas. Estado documentado: **1 de diciembre de 2026**, con el estado de publicación revisado el **9 de diciembre de 2026**.
> Fuente de verdad: el código del repositorio (rama `main`, commit `84d20d7`). **Atlas Cloud** y **Atlas Security** ya están subidos; la nube sigue sin activar en la web.
>
> **Cómo leer el estado.** En todo el documento se distingue:
>
> - **Publicado:** está en la web pública `ferrerversion.github.io/Atlas`.
> - **Implementado sin publicar:** el código existe, está probado y está en el repositorio, pero **no está activo** para los usuarios: la web publicada no tiene un proyecto de Supabase conectado.
> - **Parcial**, **planificado** y **no implementado.**
>
> Nada de este documento describe funciones que no existan en el código.

Documentos complementarios (misma carpeta):

| Documento | Contenido |
|---|---|
| [ATLAS_FEATURES_CATALOG.md](ATLAS_FEATURES_CATALOG.md) | Catálogo de funciones: dónde está cada una, opciones, dependencias, estado |
| [ATLAS_TECHNICAL_ARCHITECTURE.md](ATLAS_TECHNICAL_ARCHITECTURE.md) | Arquitectura técnica en detalle, con diagramas |
| [ATLAS_SECURITY_OVERVIEW.md](ATLAS_SECURITY_OVERVIEW.md) | Resumen de seguridad y privacidad (enlaza la auditoría completa) |
| [ATLAS_ROADMAP.md](ATLAS_ROADMAP.md) | Hoja de ruta: confirmado frente a ideas |
| [ATLAS_MANUAL_DE_USUARIO.md](ATLAS_MANUAL_DE_USUARIO.md) · [PDF](ATLAS_MANUAL_DE_USUARIO.pdf) | Manual para usuarios finales (PDF A4 de 41 páginas, 16 capítulos) |
| [screenshots/](screenshots/) | 48 capturas reales de Atlas (ver §17) |

Otra documentación del repositorio:

- [README](../../README.md)
- [Documentación técnica previa (PDF)](../Atlas-Navegacion.pdf)
- [Atlas Cloud](../cloud/ATLAS_CLOUD_ARCHITECTURE.md)
- [Auditoría de seguridad](../security/ATLAS_SECURITY_AUDIT.md)

---

## Índice

1. Presentación de Atlas
2. Identidad y diseño
3. Funcionalidades completas
4. Sistema de mapas
5. Sistema de navegación
6. Modo Rally
7. Cuenta y perfil
8. Base de datos y backend
9. Premium y monetización
10. Arquitectura técnica
11. Seguridad y privacidad
12. Funcionamiento offline y PWA
13. Instalación y desarrollo
14. Estado actual del proyecto
15. Roadmap
16. Glosario
17. Anexo: capturas y verificación

---

## 1. Presentación de Atlas

### Qué es

Atlas («Atlas · Navegación») es una **aplicación web progresiva (PWA) de navegación**:

- Funciona en el navegador del ordenador y del móvil, y se puede instalar como app.
- Busca lugares reales, calcula rutas con un **motor A\* propio**, sobre la red de carreteras de OpenStreetMap descargada en el momento.
- Guía paso a paso con el GPS del dispositivo.
- Ofrece un **Modo Rally**: un copiloto digital a pantalla completa, en horizontal, con notas de curvas generadas a partir de la geometría real de la carretera, y que registra el recorrido.

### Qué problema pretende resolver

- Ofrecer **navegación sin cuenta, sin rastreo y sin servidor propio obligatorio**: todo se calcula en el dispositivo y la ubicación nunca se envía a ningún servidor de Atlas.
- Mostrar **solo nombres geográficos reales**: nunca se inventan calles, ciudades ni establecimientos.
- Dar al conductor aficionado una **lectura de carretera tipo rally** (curvas, ángulos, distancias) y un **informe descriptivo** de cada recorrido.
- Hacer del mapa algo personal: **10 estilos visuales** (de clásico a cyberpunk, blueprint, arcade o fantasía) sin perder legibilidad.

### Objetivos principales

1. Navegación útil en coche y a pie con datos abiertos (OpenStreetMap).
2. Privacidad por diseño: local-first, GPS solo a petición, sin telemetría.
3. Una experiencia visual distintiva y cuidada en escritorio y móvil.
4. Fiabilidad comprobable: 735 pruebas automatizadas entre unitarias, de integración, de base de datos y de extremo a extremo (§13).

### Filosofía del producto

- **Datos reales o nada.** Si no hay datos de carreteras, Atlas no inventa una ruta: explica el motivo.
- **Local-first.** El dispositivo es la fuente de la verdad. La nube (Atlas Cloud, sin publicar) es una copia opcional.
- **Descriptivo, no competitivo.** Los informes de recorrido no tienen clasificaciones, récords ni comparaciones, ni muestran límites de velocidad: Atlas no dispone de datos fiables de límites.
- **Nada interrumpe la conducción.** No hay ventanas emergentes de cuenta ni sincronización durante la navegación, y la simulación se bloquea cuando se detecta que el usuario conduce.

### Público objetivo

- Conductores que quieren una navegación sencilla y privada en el navegador.
- Aficionados a la conducción en carretera que valoran una lectura de curvas tipo rally y el historial de sus recorridos, siempre respetando las normas de tráfico.
- Personas que usan mapas de formas creativas: estilos visuales y mapas propios calibrados sobre una imagen.
- Desarrolladores interesados en un motor de rutas A\* abierto y probado.

### Diferencias respecto a otras aplicaciones de navegación

| Atlas | Navegadores comerciales habituales |
|---|---|
| Rutas calculadas en el propio dispositivo (A\*) con datos OSM descargados en el momento | Rutas calculadas en servidores propios |
| Sin cuenta obligatoria; ubicación solo a petición y nunca enviada | Cuenta y telemetría habituales |
| 10 estilos de mapa temáticos | Uno o dos estilos |
| Modo Rally con notas de curvas generadas desde la geometría | No disponible |
| Editor de mapas personalizados (imagen calibrada + red propia) | No disponible |
| **Sin** tráfico en tiempo real, restricciones de giro, carriles ni límites de velocidad | Sí |
| Depende de servicios públicos de OSM: una ruta larga puede tardar decenas de segundos con los servidores saturados | Respuesta inmediata |

### Propuesta de valor

Navegación privada, visualmente distintiva y honesta con sus datos, con un modo de lectura de carretera único y sin coste ni registro.

---

## 2. Identidad y diseño

### Nombre y concepto

- «Atlas», con el subtítulo «Navegación»: una colección de mapas, que encaja con los múltiples estilos.
- Logotipo: un cuadrado redondeado oscuro con una punta de flecha de navegación en degradado azul y violeta (ver la cabecera en las capturas).
- Nombre técnico del paquete: `atlas-nav`.

### Identidad visual e interfaz

| Elemento | Implementación |
|---|---|
| Superficies | Paneles translúcidos con desenfoque (*glassmorphism* suave), esquinas de 16–24 px y sombras difusas |
| Color de acento | **Deriva del estilo de mapa activo** (`uiAccentFor`): azul en Clásico, cian en Oscuro Premium, magenta en Cyberpunk, rojo en Topográfico o Fantasía… Siempre con contraste ≥ 4,5:1 (probado en los 10 temas, en claro y en oscuro). No hay un selector de color aparte |
| Modo de interfaz | Claro, Oscuro o Automático (según el sistema) |
| Modo Rally | Paleta propia: Rojo, Amarillo, Azul, Mono, más un modo nocturno de negro puro |

### Tipografías

Todas se sirven localmente con `@fontsource`: no hay peticiones a Google Fonts.

| Fuente | Uso |
|---|---|
| Inter (variable) | Toda la interfaz |
| Orbitron | Tema Cyberpunk y cifras del Modo Rally |
| Press Start 2P | Tema Retro Arcade |
| JetBrains Mono | Tema Blueprint |
| Cinzel | Tema Fantasía |
| Caveat | Tema Dibujo a mano |

### Iconografía

- Iconos lineales de **Lucide React**.
- Marcadores de Leaflet generados como HTML con los iconos de Lucide convertidos a SVG una sola vez.
- Los iconos de los puntos de interés tienen color por categoría.

### Diseño responsive

| Escritorio (≥ 768 px) | Móvil |
|---|---|
| Panel lateral flotante a la izquierda (cabecera, buscador, pestañas, contenido) y controles del mapa a la derecha | Buscador y avatar arriba; panel inferior deslizable con asa (zona táctil de 44 px) y pestañas |
| Navegación: tarjeta de maniobra arriba y barra de controles abajo | Igual, adaptado; en **horizontal**, una columna lateral compacta |
| Modo Rally: disposición horizontal ampliada en tablets | Pantalla completa y horizontal (en iOS se pide girar el teléfono) |

### Experiencia de usuario

- **Accesibilidad.** Pestañas con el patrón WAI-ARIA (flechas, Inicio, Fin), etiquetas accesibles en todos los botones, avisos con `role="alert"` y `prefers-reduced-motion`, que desactiva los efectos.
- **Confirmaciones.** Toda acción destructiva pide confirmación (borrar favoritos, recorridos o la cuenta).
- **Mensajes.** Están en español y explican el motivo y qué hacer.

### Temas y estilos disponibles (10)

Hay capturas reales de cada uno en `screenshots/settings/tema-*.webp`.

| Estilo | Base cartográfica | Rasgos |
|---|---|---|
| Clásico | OpenStreetMap | Familiar y legible (por defecto) |
| Minimalista | Esri Light Gray | Escala de grises, máxima legibilidad |
| Satélite | Esri World Imagery | Imagen aérea con calles OSM superpuestas |
| Topográfico | OpenTopoMap | Curvas de nivel y relieve |
| Oscuro Premium | Esri Dark Gray | Fondo grafito, autopistas ámbar, ruta cian |
| Cyberpunk | Dark Gray recoloreado | Neón magenta y cian, ruta animada, Orbitron, *scanlines* |
| Blueprint | Dark Gray azulado | Plano técnico, rejilla, nodos, monoespaciada |
| Retro Arcade | Teselas pixeladas | Colores intensos, tipografía de 8 bits |
| Fantasía | OpenTopoMap sepia | Pergamino, caminos a tinta, sellos |
| Dibujo a mano | Esri Light Gray tenue | Trazos a lápiz, rotulación manuscrita |

Cinco temas antiguos se **fusionaron** con su equivalente: Mundo abierto, Vintage, Blanco y negro, Holográfico y Caótico. Si alguien los tenía guardados, migran solos.

---

## 3. Funcionalidades completas

El detalle de cada función (ubicación en la interfaz, opciones, dependencias, limitaciones) está en [ATLAS_FEATURES_CATALOG.md](ATLAS_FEATURES_CATALOG.md). Resumen:

| # | Función | Dónde | Estado |
|---|---|---|---|
| 1 | Mapa interactivo (zoom, arrastre, pellizco, ubicación, ajuste a la ruta) | Pantalla principal | Publicado |
| 2 | Búsqueda con autocompletado (lugares, calles, POIs, coordenadas, categorías, favoritos, historial) | Buscador | Publicado |
| 3 | Ficha de lugar («Ir aquí», «Desde aquí», «Añadir parada», «Cargar calles», favorito) | Pestaña Explorar | Publicado |
| 4 | Puntos de interés reales (12 categorías, vía Overpass) | Explorar | Publicado |
| 5 | Menú del mapa («Ruta desde/hasta aquí», «Añadir como parada», «Guardar como favorito», «¿Qué hay aquí?») | Clic o pulsación en el mapa | Publicado |
| 6 | Rutas A\* con paradas múltiples (añadir, quitar, reordenar, invertir); coche o a pie; más rápida o más corta; evitar autovías | Pestaña Ruta | Publicado |
| 7 | Indicaciones paso a paso (giros, rotondas, autopistas, paradas) | Pestaña Ruta | Publicado |
| 8 | Navegación GPS (medición en vivo, desvíos, recálculo, voz, simulación ×8, cámara rumbo arriba, norte o libre, horizontal) | «Iniciar» | Publicado (probado con GPS simulado) |
| 9 | Detección de conducción y bloqueo de la simulación | Navegación | Publicado |
| 10 | Modo Rally (notas de curvas, velocidad, distancia, secuencia, colores, pantalla limpia, nocturno) | Botón de bandera en la navegación | Publicado (probado con GPS simulado) |
| 11 | Informes de recorrido e Historial Rally | Al finalizar en Rally; pestaña Guardado | Publicado |
| 12 | Favoritos con nombre propio | Ficha, menú del mapa, paradas, «Guardar mi ubicación»; pestaña Guardado | Publicado |
| 13 | 10 estilos de mapa | Pestaña Estilos / botón de capas | Publicado |
| 14 | Perfil local (nombre, foto) | Avatar de la cabecera | Publicado |
| 15 | Ajustes por categorías | Pestaña Ajustes | Publicado |
| 16 | Editor de mapas personalizados (`/custom`) | Ajustes → Editor de mapas | Publicado |
| 17 | Demo offline (extracto real de Buñol) | Ajustes → Cargar demo offline | Publicado |
| 18 | PWA instalable con caché de la app y las teselas | Navegador | Publicado |
| 19 | Cuenta opcional (registro, confirmación, inicio y cierre de sesión, recuperación, MFA, eliminación) | Ajustes → Cuenta y nube | **Implementado sin publicar** |
| 20 | Sincronización local-first con migración | Cuenta y nube | **Implementado sin publicar** |
| 21 | Atlas Premium (Stripe Checkout, portal, restaurar) | Cuenta y nube | **Implementado sin publicar** (probado solo con Stripe simulado) |
| 22 | Exportar recorrido en GPX (Premium) | Informe de un recorrido guardado | **Implementado sin publicar** |
| 23 | Vehículos | Solo la tabla en la base de datos | **Parcial**: sin interfaz |
| 24 | Funciones Pro (Rally Pro, análisis avanzado, mapas avanzados, planificación avanzada) | Listadas en Premium como «próximamente» | **Planificado**: sin código |

---

## 4. Sistema de mapas

### Tecnología

- **Leaflet 1.9** con **React-Leaflet**, con **teselas ráster**: no hay teselas vectoriales.
- Encima, **capas vectoriales propias** dibujadas en *canvas*:
  - calles OSM por clase de vía;
  - la ruta;
  - las etiquetas de calle;
  - los marcadores.
- **Rotación e inclinación.** Se hacen con transformaciones CSS 3D del contenedor (`perspective · rotateX · rotateZ`), porque Leaflet no las tiene; los clics se traducen con la homografía inversa.

### Proveedores de cartografía

Ninguno requiere clave API:

| Proveedor | Uso |
|---|---|
| OpenStreetMap (tile.openstreetmap.org) | Clásico |
| Esri World Imagery | Satélite |
| Esri Light/Dark Gray Canvas | Minimalista, Oscuro, Cyberpunk, Blueprint, Dibujo a mano |
| Esri World Street Map | Disponible en los proveedores |
| OpenTopoMap | Topográfico, Fantasía |

### Fuentes de datos

| Dato | Servicio | Política aplicada |
|---|---|---|
| Autocompletado | **Photon** (komoot) | Antirrebote de 180–220 ms, mínimo 3 letras, caché |
| Búsqueda completa y dirección de un punto | **Nominatim** (OSMF) | Máximo 1 petición por segundo; solo al pulsar Enter o elegir un punto |
| Red viaria y puntos de interés | **Overpass API** (overpass-api.de, overpass.private.coffee, maps.mail.ru) | Máximo 2 consultas simultáneas; espejos de uno en uno; un solo respaldo tras 15 s; caché de 7 días en IndexedDB |
| Demo sin conexión | Extracto real de Buñol en `src/data/` | Licencia ODbL |

### Representación de carreteras

- **Tipos de vía.** Las vías OSM (`highway=*`) se dibujan con color, grosor y discontinuidad según su clase y el tema.
- **Carga automática.** Con zoom ≥ 15 se descargan automáticamente las calles de la zona (se puede desactivar en Ajustes) o con el botón «Cargar calles reales de esta zona».
- **Zona dibujada.** Solo se dibujan las vías visibles más una pantalla de margen.
- **Tope en memoria.** Hay un tope de 50.000 vías: al superarlo se liberan las zonas alejadas.

### Zoom y desplazamiento

- **Interacción:** botones +/−, rueda, pellizco y arrastre.
- **Centrado:** «Mi ubicación» y «Volver a la ubicación seleccionada».
- **Ajuste a la ruta:** botón «Ajustar a la ruta».
- **Teselas precargadas:** un anillo alrededor de la pantalla, para no ver huecos al desplazarse.

### Capas, temas y marcadores

- **Por tema.** Cada tema define la capa base y de etiquetas (con filtro CSS y opacidad), la capa vectorial de calles, el estilo de la ruta, la forma de los marcadores, el estilo de los POI y los efectos (resplandor, *scanlines*, rejilla, papel).
- **Marcadores:**
  - origen A, paradas numeradas y destino B, arrastrables;
  - favoritos con estrella (el nombre aparece con zoom ≥ 15);
  - POI por categoría;
  - el usuario: punto azul, o flecha con rumbo al navegar.

### Puntos de interés

- **12 categorías:** gasolineras, talleres, concesionarios y garajes, tiendas, restaurantes, aparcamientos, aeropuertos, puertos, lugares emblemáticos, hospitales y centros de salud, comisarías y barrios.
- **Origen:** siempre se descargan de OSM. Los que no tienen nombre aparecen como «(sin nombre en OSM)».

### Limitaciones cartográficas

- Sin teselas vectoriales: los colores de agua, parques y edificios se aproximan con filtros, y los textos impresos en las teselas giran con el mapa.
- Esri Canvas tiene detalle nativo hasta el zoom 16; por encima, las calles se dibujan en vectorial.
- La calidad de los datos depende de OSM en cada zona.

### Gestión de datos de mapas

- **Caché de IndexedDB** (`atlas-nav/kv`): 7 días de caducidad, como máximo 400 consultas y unos 200 MB. Lo caducado se borra al abrir la app.
- **Teselas:** el service worker guarda una copia durante 14 días (como máximo 3.000) para usarla sin conexión; con red se piden al servidor, que decide si han cambiado.

---

## 5. Sistema de navegación

### Cálculo de rutas (`features/routing/`)

```mermaid
flowchart LR
  A[Origen, paradas, destino] --> B[Descarga de calles<br/>Overpass por celdas]
  B --> C[Grafo dirigido<br/>graph.ts]
  C --> D[Ajuste de cada punto<br/>a la calle más cercana]
  D --> E[A* por tramos<br/>astar.ts]
  E --> F[Tiempo realista<br/>travelTime.ts]
  F --> G[Instrucciones<br/>routeInstructions.ts]
  G --> H[Ruta en el mapa,<br/>resumen y pasos]
```

1. **Grafo.**
   - Las vías se dividen en las intersecciones (y cada ~250 m en las vías largas).
   - Cada arista conserva su geometría, nombre, tipo y velocidad (`maxspeed`, o una por defecto según el tipo).
   - Las vías de doble sentido generan dos aristas; las de sentido único y las rotondas, una.
   - **Restricciones de acceso** con la jerarquía de OSM: en coche, `motorcar` > `motor_vehicle` > `vehicle` > `access`; a pie, `foot` > `access`.
   - Es **incremental**: las vías nuevas se añaden sin reconstruirlo, y hay pruebas de que el resultado es idéntico.
2. **Ajuste.** Cada punto se proyecta sobre el punto exacto de la calle más cercana (máximo 1,5 km) mediante un índice espacial. En coche también se usan las pistas (`track`), a baja velocidad.
3. **A\*.**
   - Montículo binario; coste = tiempo realista o distancia.
   - Heurística: distancia *haversine* (dividida por la velocidad máxima en modo «más rápida»), que nunca sobreestima, así que la ruta es óptima.
   - Penaliza dar la vuelta: 40 s en un cruce y 60 s contra el rumbo en un recálculo.
   - Errores tipados: grafo vacío, nodo inexistente, destino inalcanzable, límite superado.
4. **Tiempo realista.** La velocidad en curva es $v=\sqrt{2{,}6\cdot R}$; se acelera a 1,2 m/s² y se frena a 2 m/s², y se suman unos segundos por giro.
5. **Instrucciones.** Una maniobra solo se anuncia si hay una decisión real en el cruce (giros suaves, normales o bruscos, bifurcaciones, rotondas con número de salida, incorporación y salida de autopista, paradas, llegada). Medido en 203 rutas reales: de 12,9 a 7,6 instrucciones por ruta.
6. **Descarga de datos.**
   - Trayectos cortos: todas las calles de la zona.
   - Trayectos largos: calles de 1 km alrededor de cada parada, un anillo de acceso de 5 km y un corredor de vías principales.
   - Si falta algún dato, la ruta se marca como **aproximada**.

### Selección de origen, destino y paradas

- **Desde la pestaña Ruta:**
  - campos con autocompletado;
  - «Usar mi ubicación como origen»;
  - añadir, quitar o reordenar paradas (botones o arrastre);
  - «Invertir»;
  - guardar una parada como favorito.
- **Desde la ficha de un lugar:** «Ir aquí», «Desde aquí» o «Añadir parada».
- **Desde el menú del mapa:** «Ruta desde aquí», «Ruta hasta aquí» o «Añadir como parada».
- **Opciones de la ruta:** coche o a pie, más rápida o más corta, evitar autopistas y autovías.

### Navegación y seguimiento GPS

- **«Iniciar» abre el modo navegación:**
  - tarjeta con la próxima maniobra, la distancia y la calle;
  - barra con la velocidad, lo que queda (distancia, tiempo, hora de llegada), la distancia recorrida y el tiempo de viaje;
  - maniobra anterior y siguiente;
  - ▶ simular (×8), seguir mi ubicación GPS, voz, Modo Rally y salir.
- **Medición en vivo.**
  - Cada lectura del GPS se proyecta sobre la ruta.
  - Se descartan los saltos imposibles y se indica la calidad de la señal.
  - Sin señal (túneles), el avance se estima durante 30 s como máximo.
  - La pantalla se mantiene encendida.
- **Ahorro de batería.** El GPS de alta precisión solo funciona mientras se navega (se puede desactivar en Ajustes).

### Orientación de cámara

- **Rumbo arriba:** el mapa gira con la marcha y se inclina en perspectiva.
- **Norte arriba:** plano.
- **Vista libre:** arrastrar, girar e inclinar; se vuelve con «Recentrar» o tras 15 s sin tocar, si está activado «Volver a seguir automáticamente».
- **Rumbo.** Se toma de la tangente de la ruta si el movimiento coincide con ella, y del movimiento si no; parado, se conserva (el mapa no gira en un semáforo).
- **Zoom al navegar:** Lejos, Medio, Cerca o Muy cerca.

### Recalculado de rutas

- **Desvío.**
  - Se tolera según la precisión del GPS y no se cuentan las lecturas imprecisas.
  - El sentido contrario por la propia calle de la ruta se detecta.
  - Se recalcula tras 3 lecturas y 6 s fuera (o 60 m recorridos), con 15 s como mínimo entre recálculos.
- **Ruta nueva.** Se recalcula desde la posición actual, **en el sentido de la marcha**, y se conservan las paradas pendientes.

### Distancias y tiempos

- Distancia y tiempo por tramo y en total, y hora de llegada.
- **Voz** (síntesis del propio navegador, en local):
  - aviso previo unos 25 s antes;
  - aviso al llegar a la maniobra;
  - «Continúa durante…».

### Detección de conducción

- **Estados:** máquina `stationary · moving · driving · gps-unavailable`, con la mediana de la velocidad en 12 s.
- **Umbrales:**
  - vehículo: desde 25 km/h sostenidos (o picos de 40 km/h);
  - entrada en «conduciendo»: tras 8 s;
  - salida: 90 s parado, 30 s caminando o 60 s sin señal.
- **Efecto:** mientras se conduce, ▶ (simular) queda bloqueado con un candado. Se puede desactivar en Ajustes.

### Limitaciones

- **Sin** tráfico en tiempo real, restricciones de giro, carriles ni datos de elevación: en los puertos de montaña el tiempo puede quedarse corto.
- **Alcance:** rutas en vivo de hasta ~300 km en coche y ~25 km a pie.
- **Velocidad de cálculo:** depende de Overpass, un servicio público. Medido el 26/11/2026: una ruta de 40 km tardó entre 57 y 163 s con los servidores saturados.
- **Pruebas en carretera:** la navegación, la voz y el Modo Rally **solo se han probado con GPS simulado**, no en un coche real.

---

## 6. Modo Rally

### Funcionamiento

- **Activar y salir.** Se activa con el botón de bandera («Modo Rally») durante una navegación. Se sale con ✕, y la navegación normal sigue intacta.
- **Base compartida.** Usa la misma ruta, el mismo avance, la misma medición GPS y los mismos recálculos; solo cambia la presentación (`RallyHUD.tsx`).
- **Pantalla.** En el móvil pide pantalla completa y horizontal. Si el navegador no lo permite (iOS), un aviso pide girar el teléfono.

### Interfaz horizontal

Captura: `screenshots/rally/13-rally-horizontal.webp`.

| Zona | Contenido |
|---|---|
| Barra superior | Estado de grabación (REC, o «SIM · NO SE REGISTRA» en simulación), señal, distancia restante; botones de pausa, mapa, pantalla limpia, color, modo nocturno, voz, salir del modo rally y salir de la navegación |
| Izquierda | **Velocidad** en km/h, «—» si la última lectura tiene más de 5 s o precisión peor que 50 m; botón «Finalizar recorrido» |
| Centro | **Curva actual**: flecha con su forma, dirección y ángulo («IZQUIERDA 45°»), clase («Curva suave»), **distancia** con barra de anticipación y aviso «PREPARA», «AHORA» |
| Derecha | **Después**: la siguiente curva; **secuencia** de notas («IZQ 45 · IZQ 35 · 450 · LLEGADA»); restante, llegada, vía, tiempo, total |

### Información de curvas y ángulos (`features/navigation/pacenotes.ts`)

- **Formación de curvas.** En cada vértice de la geometría OSM se mide el cambio de rumbo; los vértices seguidos que giran hacia el mismo lado forman una curva, con su ángulo total y su radio.
- **Umbral.** Menos de 20° no se canta.
- **Clases:**

  | Clase | Ángulo |
  |---|---|
  | Muy suave | < 35° |
  | Suave | < 60° |
  | Media | < 90° |
  | Cerrada | < 120° |
  | Muy cerrada | < 150° |
  | Horquilla | 150° o más |

  También cuenta el radio: se toma la clase más suave de las dos.
- **Redondeo.** Los ángulos se redondean de 5 en 5 hasta 45° y de 15 en 15 después; se marcan con «≈» si salen de una sola esquina.
- **Maniobras.** Las maniobras de la ruta (cruces, rotondas, incorporaciones, salidas, paradas, llegada) sustituyen a la curva de la geometría en ese punto.
- **Encadenado.** Dos notas a menos de 40 m se encadenan («DER 60 Y IZQ 90»).
- **Fuera de ruta.** No se muestran notas viejas («FUERA DE RUTA · Recalculando»).

### Velocidad, distancia y estadísticas

- **Velocidad.** Es la del GPS (o la derivada de las lecturas); 0 por debajo de 3 km/h.
- **Media.** Solo se calcula con ≥ 1 min y ≥ 300 m medidos.
- **Sin límite de velocidad:** no hay datos fiables.

### Grabación de recorridos (`hooks/useRallyRecorder.ts`)

- **Inicio.** Empieza al activar el Modo Rally, **solo con lecturas reales del GPS** (nunca con la simulación). «REC» la pausa.
- **Guardado seguro.** El recorrido en curso se guarda en IndexedDB en bloques de 600 lecturas, así que se recupera si se cierra la app.
- **Salir de la navegación.** El recorrido queda «sin terminar»; no se genera un informe automático ni se pierde (`RallyPending.tsx`).

### Informes (`features/rally/tripStats.ts`, `components/rally/TripReport.tsx`)

- **Filtrado:**
  - lecturas con precisión peor que 50 m;
  - saltos de más de 400 km/h;
  - aceleraciones de más de 1,3 g;
  - los huecos de más de 15 s no suman distancia.
- **Contenido del informe:**
  - **mapa** oscuro con el trazado real coloreado por velocidad y la ruta planificada en discontinuo, con inicio y fin;
  - **perfil de velocidades**: porcentaje del tiempo en movimiento en cada intervalo (0–60, 60–100, 100–200, 200–250 y 250+ km/h), que siempre suma 100,0 %;
  - **tarjetas**: distancia, duración, media total, media en movimiento, máxima sostenida (en dos lecturas fiables seguidas), tiempo en movimiento, tiempo detenido, inicio y fin;
  - **calidad de los datos.**
- **Datos insuficientes.** Con menos de 20 lecturas válidas, menos de 1 min en movimiento o menos del 60 % de lecturas válidas, no se muestran velocidades: solo un aviso.

### Guardado de sesiones (Historial Rally)

- **Qué se guarda.** Solo lo que el usuario decide guardar, con un nombre, en IndexedDB (`atlas-rally`): un índice ligero y el informe completo, con el trazado simplificado a ≤ 2.000 puntos (~70 KB para 10 h).
- **Dónde.** En la pestaña **Guardado**: se busca por nombre, se ordena, se abre, se renombra y se elimina.
- **Límite:** 300 recorridos en el dispositivo.

### Limitaciones y funciones pendientes

- Las notas dependen del detalle de OSM: en tramos con pocos nodos, el ángulo es aproximado.
- No hay notas de rasante ni de firme (no hay elevación).
- La voz lee las indicaciones normales, no las notas Rally.
- La resolución del GPS (~1 lectura por segundo) limita la precisión de la máxima y del perfil.
- **Rally Pro** aparece en Premium como «próximamente» y **no tiene código**.

---

## 7. Cuenta y perfil

| Elemento | Estado | Detalle |
|---|---|---|
| **Perfil local** | Publicado | Se abre con el avatar. Nombre o apodo (1–30 caracteres; no tiene que ser real) y foto opcional: se recorta en un círculo y se reduce a 256 × 256 en el navegador (WebP o JPEG, ~120 KB), y se guarda en IndexedDB. Sin correo ni contraseña. El nombre va con las preferencias (`localStorage`). Muestra estadísticas locales: favoritos, recorridos y km guardados |
| **Preferencias** | Publicado | Pestaña Ajustes (§3, catálogo) |
| **Datos locales** | Publicado | Todo en el dispositivo (§12) |
| **Registro con correo y contraseña** | Implementado sin publicar | Casilla de consentimiento obligatoria; contraseña de 10 caracteres o más con letras y números; **confirmación por correo** |
| **Inicio y cierre de sesión** | Implementado sin publicar | Sesión restaurada al abrir la PWA. Bloqueo progresivo tras 5 contraseñas incorrectas. Cerrar sesión no borra nada del dispositivo |
| **Recuperar la contraseña** | Implementado sin publicar | Enlace por correo que vuelve a Atlas para elegir otra |
| **Verificación en dos pasos (TOTP)** | Implementado sin publicar | Opcional; con ella activada, la base de datos exige el código para ver o tocar los datos |
| **Cerrar sesión en todos los dispositivos** | Implementado sin publicar | Revoca todas las sesiones |
| **Cerrar sesión y borrar los datos de este dispositivo** | Implementado sin publicar | Para dispositivos compartidos |
| **Perfil en la nube** | Implementado sin publicar | Sube el nombre y la foto (también sin Premium) |
| **Eliminación de la cuenta** | Implementado sin publicar | Pide la contraseña (y el código, si hay MFA) y escribir «ELIMINAR». La hace el servidor: cancela Stripe, borra los archivos y la cuenta. **No toca los datos del dispositivo** |
| **Datos en la nube** | Implementado sin publicar | Solo lo que el usuario sincroniza (§8) |

> En la versión publicada **no existe ninguna cuenta**. La sección «Cuenta y nube» solo aparece si la compilación se hace con las variables de Supabase.

---

## 8. Base de datos y backend

> **Estado: implementado y probado contra la pila LOCAL de Supabase (Docker); sin desplegar.** Hasta que se cree el proyecto de Supabase y se configure, Atlas no tiene backend en producción.

### Arquitectura

```mermaid
flowchart LR
  subgraph Dispositivo
    UI[App React] --> L[(IndexedDB y localStorage)]
    UI --> SE[Motor de sincronización<br/>cola + versiones]
  end
  SE -->|JWT| PR[PostgREST]
  UI -->|JWT| AU[Supabase Auth]
  UI -->|JWT| ST[Storage<br/>tracks · avatars]
  UI -->|JWT| EF[Edge Functions]
  PR --> PG[(PostgreSQL<br/>RLS)]
  EF -->|service_role| PG
  EF -->|clave secreta| SP[Stripe]
  SP -->|webhook firmado| EF
```

### Servicios

| Servicio | Uso |
|---|---|
| Supabase Auth (GoTrue) | Cuentas, MFA TOTP, *hook* de bloqueo por cuenta |
| PostgREST | Acceso a las tablas con RLS |
| PostgreSQL 17 | Datos y reglas |
| Supabase Storage | Archivos privados |
| Edge Functions (Deno) | Pagos y operaciones sensibles |
| `pg_cron` | Purgas y alertas |

### Tablas y relaciones

Esquema `public` (datos del usuario, con RLS). Todas las tablas tienen `user_id` con FK a `auth.users` y `on delete cascade`.

| Tabla | Contenido clave |
|---|---|
| `profiles` | nombre, `avatar_path`, id del perfil local, consentimientos |
| `user_settings` | ajustes sincronizados (JSON ≤ 16 KB) |
| `favorites` | `client_id` (id local), nombre, lat/lng, dirección, `deleted_at` (lápida) |
| `vehicles` | nombre, tipo (solo el esquema) |
| `rally_sessions` | resumen del recorrido, `track_path` (archivo), `vehicle_id` |
| `rally_speed_buckets` | perfil de velocidades (FK compuesta a la sesión) |
| `sync_metadata` | marcas por dispositivo |

| Esquema privado | Contenido |
|---|---|
| `billing` | `billing_customers`, `subscriptions`, `billing_webhook_events`, `request_log` |
| `audit` | `security_events`, `alerts_raised`, `auth_failures` |
| `private` | Funciones internas |

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : tiene
  AUTH_USERS ||--o| USER_SETTINGS : tiene
  AUTH_USERS ||--o{ FAVORITES : guarda
  AUTH_USERS ||--o{ VEHICLES : registra
  AUTH_USERS ||--o{ RALLY_SESSIONS : graba
  RALLY_SESSIONS ||--o{ RALLY_SPEED_BUCKETS : "perfil"
  VEHICLES |o--o{ RALLY_SESSIONS : "usado en"
  AUTH_USERS ||--o{ SUBSCRIPTIONS : "billing"
```

### Esquema de datos y reglas

- **Identificadores y versiones.** UUID; `version` gestionada por trigger (concurrencia optimista); `user_id` inmutable.
- **Restricciones.** `CHECK` de rangos y formatos; cuotas por usuario (5.000 favoritos, 10.000 recorridos).
- **Borrado lógico.** Lápidas `deleted_at`, purgadas a los 30 días por `pg_cron`.
- **Migraciones.** 8 archivos en `supabase/migrations/`. Detalle: [docs/cloud/ATLAS_DATABASE_SCHEMA.md](../cloud/ATLAS_DATABASE_SCHEMA.md).

### Autenticación

- Correo y contraseña con confirmación.
- JWT de 1 h con rotación de refresh tokens.
- MFA TOTP.
- Exige la contraseña actual para cambiarla.
- Bloqueo progresivo por cuenta.

### Storage

| Bucket | Visibilidad | Nombre | Tamaño máximo | Cuota |
|---|---|---|---|---|
| `tracks` | privado | `<uid>/<uuid>.json\|gpx` | 10 MB | 10.050 archivos |
| `avatars` | privado | `<uid>/avatar-<id>.webp\|jpg\|png` | 512 KB | 3 archivos |

### Edge Functions

| Función | Qué hace |
|---|---|
| `create-checkout-session` | Inicia la compra en Stripe (el precio lo pone el servidor) |
| `stripe-webhook` | Única vía para conceder o retirar Premium: firma, idempotencia, lectura fresca |
| `create-customer-portal` | Portal de Stripe |
| `get-entitlements` | Permisos calculados en el servidor |
| `sync-subscription` | «Restaurar acceso» y reconciliación programada |
| `delete-account` | Exige una autenticación reciente y MFA |

### Sincronización

- **Funcionamiento.** Cola local en IndexedDB; subida con versión; bajada desde un cursor; lápidas; conflictos resueltos por «gana el cambio más reciente».
- **Cuándo no actúa.** Nunca durante la navegación ni por cada lectura del GPS.
- **Detalle:** [docs/cloud/ATLAS_SYNC.md](../cloud/ATLAS_SYNC.md).

### Seguridad

Ver §11.

### Copias de seguridad

- Supabase hace copias diarias; la restauración a un instante concreto (PITR) es un complemento de pago.
- **No se ha probado ninguna restauración**: no hay proyecto en producción.
- Procedimiento: [docs/security/ATLAS_INCIDENT_RESPONSE.md](../security/ATLAS_INCIDENT_RESPONSE.md).

### Dependencias externas

| Dependencia | Para qué |
|---|---|
| Supabase | Proyecto por crear |
| Stripe | Cuenta por crear; modo prueba primero |
| Proveedor SMTP | Correos de Auth |
| CAPTCHA (Turnstile o hCaptcha) | Recomendado; requiere cuenta |

---

## 9. Premium y monetización

> **Estado real: implementado en código y probado con un Stripe simulado (`stripe-mock` y un servidor de pruebas con estado). No hay cuenta de Stripe ni cobros reales. No disponible para los usuarios.**

| Plan | Funciones |
|---|---|
| **Gratis** (sin cuenta) | Todo lo publicado: mapas, búsqueda, rutas, navegación, Modo Rally, informes, Historial Rally, favoritos, perfil local, estilos, editor de mapas, offline. **Nada de lo actual se recorta** |
| **Cuenta gratuita** | Lo anterior, más el perfil en la nube (nombre y foto) y la exportación RGPD de los datos de la nube |
| **Premium** | Sincronización en la nube (favoritos, recorridos con trazado, ajustes, perfil), **exportar GPX**, historial en la nube sin límite. Rally Pro, análisis avanzado, mapas avanzados y planificación avanzada aparecen como **próximamente** (no implementados) |

### Precios

- **Precios mostrados:** 3,99 €/mes y 29,99 €/año (−37 %). Se configuran con `VITE_PREMIUM_PRICE_*`.
- **Precio real:** lo fijan los Price IDs del servidor.

### Pagos

- **Checkout y portal.** Stripe Checkout para pagar y el portal de Stripe para gestionar (cambiar de plan o de tarjeta, facturas, cancelar). Atlas no ve datos de tarjeta.

### Permisos

- **Quién los decide.** Los calcula el servidor a partir del estado de la suscripción.
- **Qué da acceso:** `active` y `trialing`, y `past_due` durante 3 días de gracia.
- **Volver del pago no concede nada:** solo el webhook firmado o la reconciliación.

### Cancelaciones

- **Al final del periodo:** Premium sigue hasta esa fecha.
- **Inmediata o por impago:** sin acceso.
- **Si Premium termina:** la sincronización se pausa y los datos de la nube se conservan (se pueden ver, exportar y borrar).

### Pendiente para cobrar

- Cuenta de Stripe, productos y precios, webhook y secretos.
- Textos legales: privacidad, condiciones de venta, desistimiento.
- Prueba completa en modo test.

Guía: [docs/cloud/ATLAS_DEPLOYMENT.md](../cloud/ATLAS_DEPLOYMENT.md).

---

## 10. Arquitectura técnica

Resumen; el detalle está en [ATLAS_TECHNICAL_ARCHITECTURE.md](ATLAS_TECHNICAL_ARCHITECTURE.md).

| Capa | Tecnología |
|---|---|
| Lenguaje | TypeScript 7 (estricto), SQL (PostgreSQL 17), TypeScript en Deno (Edge Functions) |
| Interfaz | React 19, Tailwind CSS 4, Lucide React; rutas con un enrutador propio (`src/app/navigation.ts`) |
| Mapas | Leaflet 1.9, React-Leaflet |
| Estado | Zustand 5 (`useAppStore` persistente, `useNavStore` en memoria, `useRallyStore`, `useCloudStore`) |
| Almacenamiento | localStorage (preferencias), IndexedDB con idb-keyval (caché, recorridos, foto, mapas propios, cola de sincronización) |
| Compilación | Vite 8, vite-plugin-pwa (Workbox) |
| Nube (sin publicar) | @supabase/supabase-js 2.119 (carga diferida), Supabase CLI 3.4, Stripe SDK 23.1 (solo en el servidor) |
| Pruebas | Vitest, Testing Library, Playwright, pgTAP |
| Calidad | oxlint, `tsc -b`, `npm audit`, escáner de secretos, GitHub Actions |

**Tamaño del código:**

- 19.175 líneas de TypeScript de la app, sin contar las pruebas;
- 7.916 líneas de pruebas en TypeScript;
- 8 migraciones SQL, 6 Edge Functions.

### Estructura de carpetas

```
src/
├── app/          App, router (/ y /custom), providers (tema y acento)
├── components/   Interfaz: layout, map, search, navigation, explore, rally, saved,
│                 favorites, profile, settings, themes, customMap, cloud, ui
├── features/     Lógica sin interfaz: routing (A*), navigation (progreso, cámara,
│                 rumbo, pacenotes, telemetría, movimiento), osm, geocoding, search,
│                 poi, map, themes, favorites, profile, rally, customMap, cloud
├── hooks/        Orquestadores sin interfaz (GPS, rutas, POIs, calles, navegación, Rally)
├── store/        Zustand: useAppStore, useNavStore, useRallyStore, useCloudStore
├── data/         Extracto OSM real de Buñol
├── styles/       globals.css, map.css, report.css
├── utils/        Geometría, distancias, HTTP limitado, almacenamiento
└── tests/        Vitest (unitarias, integración, nube, seguridad)
supabase/         Configuración, migraciones, Edge Functions, pruebas pgTAP
e2e/              Playwright (app, nube, seguridad)
scripts/          Datos OSM, PDF, seguridad (secretos y configuración), capturas del manual
docs/             Documentación (cloud, security, atlas-documentation)
```

### Flujo de datos

```mermaid
flowchart TB
  GPS[GPS del dispositivo] --> NS[useNavStore<br/>en memoria, nunca se guarda]
  NS --> NR[useNavigationRunner<br/>progreso, desvíos, voz]
  NR --> HUD[HUD de navegación / Rally]
  UI[Paneles] --> AS[useAppStore<br/>preferencias, favoritos, perfil]
  AS -->|solo al cambiar| LS[(localStorage)]
  RC[useRouteComputation] --> OV[Overpass] --> G[Grafo A*] --> AS
  AS -. cambios .-> SY[Sincronización<br/>si la activa el usuario] -.-> SB[(Supabase)]
```

---

## 11. Seguridad y privacidad

Resumen; el detalle está en [ATLAS_SECURITY_OVERVIEW.md](ATLAS_SECURITY_OVERVIEW.md) y en [docs/security/](../security/).

- **Sin cuenta (publicado).**
  - Sin backend propio.
  - La ubicación se usa solo a petición y nunca se envía.
  - Los datos quedan en el dispositivo, sin cifrar: dependen de la seguridad del dispositivo.
  - Las peticiones a servicios de mapas (OSM, Esri) revelan la zona vista a esos proveedores.
- **Autenticación y autorización (sin publicar).**
  - Supabase Auth con confirmación, MFA y bloqueo por cuenta.
  - RLS en todas las tablas.
  - `GRANT` mínimos por columna.
  - Esquemas `billing` y `audit` inaccesibles para los usuarios.
  - Storage privado por usuario.
- **Pagos.** Premium solo por el webhook firmado; claves de Stripe solo en el servidor.
- **Frontend.** CSP estricta (`script-src 'self'`), protección contra la incrustación en otras webs, sin HTML dinámico y datos externos validados.
- **Secretos.** Ninguno en el repositorio ni en el historial (escáner validado); `.env` ignorados.
- **Auditorías realizadas.** Auditoría y pentest **automatizados hechos por un asistente de IA**:
  - 29 hallazgos;
  - 0 críticos;
  - los 3 altos corregidos y verificados con pruebas;
  - 735 pruebas superadas.
- **Pendientes:**
  - **auditoría humana independiente**;
  - pruebas contra producción;
  - CAPTCHA;
  - enumeración de cuentas en el registro de Supabase (M-10, abierto).
- **Advertencia.** No se afirma que Atlas sea seguro ni esté libre de vulnerabilidades. Ver los riesgos residuales en [docs/security/ATLAS_SECURITY_AUDIT.md §6](../security/ATLAS_SECURITY_AUDIT.md).

---

## 12. Funcionamiento offline y PWA

| Aspecto | Comportamiento |
|---|---|
| **Instalación** | PWA con manifiesto (`display: standalone`, nombre «Atlas · Navegación», iconos de 192 y 512 px, *maskable*). Se instala desde el menú del navegador («Instalar aplicación» o «Añadir a pantalla de inicio»). Actualización automática (`autoUpdate`) |
| **Service worker** | Workbox: precarga el código de la app (JS, CSS, HTML, SVG, fuentes latinas). **Teselas**: primero la red, respetando las cabeceras de caché de cada servidor; la copia local (14 días, máx. 3.000) se usa sin conexión o si la red tarda más de 4 s. La demo offline y la librería de la nube solo se guardan en quien las usa. **Nunca** guarda respuestas de Supabase ni de Stripe |
| **Almacenamiento local** | `localStorage` → `atlas-nav:prefs` (preferencias, favoritos, perfil, historial de búsqueda), `atlas-cloud:*` (sesión y preferencias de la nube). **IndexedDB** → `atlas-nav/kv` (caché de Overpass y mapas propios), `atlas-rally/trips` (recorridos), `atlas-profile/kv` (foto), `atlas-sync/state` (cola de sincronización) |
| **Sin conexión funciona** | Abrir la app; el mapa y las teselas ya visitados; la búsqueda entre lugares ya cargados, favoritos e historial; **rutas por calles ya descargadas** (y por la demo offline de Buñol); favoritos; Historial Rally e informes; perfil; ajustes; editor de mapas |
| **Necesita conexión** | Teselas nuevas, buscar lugares nuevos, descargar calles nuevas (Overpass), nombres de un punto (Nominatim), cuenta, sincronización y pagos |
| **Recuperación de la conexión** | Las consultas se reintentan al usarlas. La sincronización (si está activa) sube lo pendiente al volver la red |
| **Limitaciones** | La primera visita necesita conexión. Sin IndexedDB (algún modo privado) el historial dura solo la sesión. La navegación GPS funciona sin red solo si las calles de la ruta ya estaban cargadas |

---

## 13. Instalación y desarrollo

### Requisitos

- **Node.js ≥ 20** (probado con Node 24) y npm.
- **Opcional, para la nube:** Docker y la Supabase CLI. La CLI va como dependencia de desarrollo y se usa con `npx supabase`.

### Instalación y ejecución

Estos comandos existen en `package.json` y se han ejecutado en este equipo:

```bash
npm install
npm run dev            # http://localhost:5173
npm run dev:movil      # HTTPS en la red local (GPS desde el móvil)
npm run build          # tsc -b + vite build → dist/
npm run preview        # sirve dist/
```

### Variables de entorno

Ver [.env.example](../../.env.example). Todas son **públicas**:

| Variable | Para qué |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Activan la nube. Sin ellas, Atlas funciona como hasta ahora y «Cuenta y nube» no aparece |
| `VITE_PREMIUM_PRICE_MONTHLY`, `VITE_PREMIUM_PRICE_YEARLY` | Precios mostrados |
| `VITE_PHOTON_URL`, `VITE_NOMINATIM_URL`, `VITE_OVERPASS_URLS` | Servidores de mapas alternativos |

Los secretos del servidor van en los secretos de las Edge Functions; ver [supabase/functions/.env.example](../../supabase/functions/.env.example).

### Pruebas

Resultados de la última ejecución completa, el 1/12/2026:

| Comando | Qué prueba | Resultado |
|---|---|---|
| `npm test` | Unitarias e integración (jsdom) | 395 ✓ |
| `npm run test:e2e` | e2e de la app: escritorio y móvil, con CSP | 111 ✓ (1 omitida a propósito) |
| `npm run test:db` | pgTAP: esquema, RLS, Storage, endurecimiento (necesita `npx supabase start`) | 116 ✓ |
| `npm run test:cloud` | Sincronización, pagos y pentest (necesita la pila local y `npm run stripe:mock`) | 104 ✓ + 1 fallo esperado (M-10) |
| `npm run test:e2e:cloud` | e2e de la cuenta, MFA, migración y Premium | 9 ✓ |
| `npm run lint` · `npm run typecheck` | oxlint · TypeScript | sin errores |
| `npm run bench` | Rendimiento del motor (no forma parte de `npm test`) | — |

### Despliegue

- **Web.** GitHub Pages con `.github/workflows/deploy.yml`, que ahora depende del flujo de seguridad. Este flujo está escrito pero **aún no se ha ejecutado en GitHub**.
- **Nube.** [docs/cloud/ATLAS_DEPLOYMENT.md](../cloud/ATLAS_DEPLOYMENT.md) y [la lista previa a cada lanzamiento](../security/ATLAS_SECURITY_CHECKLIST.md).

### Mantenimiento

- **Datos de demo:** `npm run data:demo` regenera el extracto de Buñol.
- **PDF técnico previo:** `npm run docs:pdf`.
- **Manual** (desde la carpeta del proyecto):
  - `node scripts/docs/capture-manual.mjs` toma las capturas. Necesita `npx vite --port 5173` y `npx supabase start`.
  - `python3 scripts/docs/compress_screenshots.py` las comprime a WebP.
  - `python3 scripts/docs/build_manual_pdf.py` genera el PDF y el Markdown a partir de `scripts/docs/manual_content.py`.
- **Comprobaciones de seguridad:** `node scripts/security/scan-secrets.mjs --history` y `node scripts/security/check-config.mjs`.
- **Dependencias:** Dependabot semanal.

---

## 14. Estado actual del proyecto

Leyenda: **Implementado** = publicado o listo en código y probado; se indica cuándo está «sin publicar».

| Funcionalidad | Estado | Finalización | Problemas conocidos | Próximas tareas |
|---|---|---|---|---|
| Mapa, estilos (10) y teselas | Implementado | 100 % | Sin teselas vectoriales; los textos de las teselas giran con el mapa | MapLibre (idea) |
| Búsqueda y geocodificación | Implementado | 100 % | El autocompletado muestra el nombre local («València») hasta elegirlo | — |
| Puntos de interés (12 categorías) | Implementado | 100 % | Depende de la calidad de OSM | — |
| Rutas A\* y paradas múltiples | Implementado | 100 % | Sin restricciones de giro ni tráfico; lento con Overpass saturado | Restricciones de giro (confirmado en el README) |
| Navegación GPS, voz y cámara | Implementado | 95 % | Solo probado con GPS simulado | Prueba en coche real |
| Detección de conducción | Implementado | 100 % | Una bici rápida (> 25 km/h) cuenta como vehículo | — |
| Modo Rally | Implementado | 90 % | Sin rasante ni firme; la voz no lee las notas | Prueba real; Rally Pro (planificado) |
| Informes e Historial Rally | Implementado | 100 % | Resolución limitada a 1 Hz | — |
| Favoritos | Implementado | 100 % | — | — |
| Perfil local y ajustes | Implementado | 100 % | El texto de «Acerca de» dice «sin cuentas ni servidor propio», desfasado si se activa la nube | Actualizar el texto |
| Editor de mapas personalizados | Implementado | 85 % | Proyección plana; tramos rectos; la imagen no se superpone al mapa real | Superposición sobre el mapa real (README) |
| PWA y offline | Implementado | 100 % | La primera visita necesita red | — |
| Cuenta (Auth, MFA, recuperación, eliminación) | Implementado sin publicar | 90 % | Supabase revela si un correo existe en el registro (M-10); sin CAPTCHA | Crear el proyecto de Supabase; CAPTCHA |
| Sincronización y migración | Implementado sin publicar | 90 % | «Perfil en la nube» no se refresca tras sincronizar; dispositivos más de 30 días sin conectar pueden conservar elementos borrados | Desplegar; refresco del estado |
| Premium y Stripe | Implementado sin publicar | 80 % | Sin cuenta de Stripe ni textos legales | Configurar Stripe en modo prueba |
| Exportar GPX | Implementado sin publicar | 100 % | La comprobación de Premium se hace en el cliente | — |
| Vehículos | Parcial | 20 % | Solo la tabla | Interfaz (sin decidir) |
| Rally Pro, análisis avanzado, mapas avanzados, planificación avanzada | Planificado | 0 % | Solo un nombre en la lista de Premium | Definir |
| Seguridad (CSP, RLS, MFA, pentest, CI) | CI publicada; el resto, implementado sin publicar | 90 % | El flujo «Seguridad» ya pasa en GitHub y bloquea la publicación; los controles de producción están sin verificar | Ver la lista de comprobación |
| Bicicleta, importar .osm, .pbf y GeoJSON | Pendiente | 0 % | — | README, «Próximas mejoras» |

---

## 15. Roadmap

Detalle en [ATLAS_ROADMAP.md](ATLAS_ROADMAP.md).

- **Corto plazo (confirmado):**
  - activar Atlas Cloud (el código ya está subido): proyecto de Supabase y variables en GitHub;
  - Stripe en modo prueba;
  - CAPTCHA;
  - textos legales;
  - prueba en un coche real.
- **Medio plazo (confirmado en el README):**
  - restricciones de giro y perfil de bicicleta;
  - superponer mapas personalizados;
  - importar `.osm`, `.pbf` y GeoJSON.
- **Largo plazo (ideas):**
  - teselas vectoriales (MapLibre);
  - motor de rutas u Overpass propio;
  - Web Worker para zonas grandes;
  - las funciones Pro listadas en Premium.
- **Hecho desde el 1/12:** subido el código de la nube y de seguridad, primera ejecución del flujo «Seguridad» en GitHub (correcta) y actualizaciones de Dependabot fusionadas.
- **Descartado:** CarPlay.

---

## 16. Glosario

| Término | Significado en Atlas |
|---|---|
| **A\*** | Algoritmo de búsqueda del camino más corto que usa una estimación (heurística) de lo que falta para llegar antes |
| **AAL1 / AAL2** | Nivel de autenticación: solo contraseña / contraseña más código de verificación |
| **Cola (outbox)** | Lista local de cambios pendientes de subir a la nube |
| **CSP** | *Content Security Policy*: lista de orígenes desde los que la página puede cargar código y datos |
| **Edge Function** | Función de servidor de Supabase (Deno) |
| **Favorito** | Lugar guardado con un nombre propio |
| **Grafo** | Red de cruces (nodos) y tramos de calle (aristas) sobre la que se calcula la ruta |
| **Heurística haversine** | Distancia en línea recta sobre la esfera terrestre |
| **Historial Rally** | Recorridos que el usuario decide guardar |
| **IndexedDB** | Base de datos del navegador para datos grandes |
| **Lápida** | Marca de «borrado» que se sincroniza para que los demás dispositivos también lo borren |
| **Local-first** | El dispositivo es la fuente de la verdad; la nube es una copia |
| **MFA / TOTP** | Verificación en dos pasos con un código de 6 cifras de una app de autenticación |
| **Modo Rally** | Presentación a pantalla completa tipo copiloto, con notas de curvas |
| **Nota (pacenote)** | Indicación de copiloto: dirección, ángulo y clase de curva |
| **Nominatim / Photon** | Servicios de búsqueda sobre los datos de OSM |
| **OSM** | OpenStreetMap, mapa libre y colaborativo |
| **Overpass** | Servicio para consultar datos de OSM por zonas (calles, POIs) |
| **Perfil de velocidades** | Porcentaje del tiempo en movimiento en cada intervalo de velocidad |
| **POI** | Punto de interés (gasolinera, restaurante…) |
| **PWA** | Web que se instala y funciona como una app, también sin conexión |
| **RLS** | *Row Level Security*: reglas de la base de datos que limitan cada fila a su dueño |
| **Service worker** | Script del navegador que guarda la app y las teselas para usarlas sin red |
| **Supabase** | Plataforma de backend (PostgreSQL, Auth, Storage, funciones) |
| **Tesela** | Imagen cuadrada del mapa base |
| **Webhook** | Aviso que Stripe envía al servidor cuando cambia un pago o una suscripción |
| **Zustand** | Librería de estado de la app |

---

## 17. Anexo: capturas y verificación

### Capturas

48 capturas reales tomadas con `scripts/docs/capture-manual.mjs` (Chromium, servidor de desarrollo, densidad de píxel 2×). Después, `scripts/docs/compress_screenshots.py` las pasa a WebP (calidad 82, ancho máximo de 1600 px): de 67 MB a 6,8 MB, con resolución suficiente para imprimir.

| Carpeta | Contenido |
|---|---|
| `dashboard/` | Inicio (escritorio y móvil), búsqueda, ficha, POIs, menú del mapa, favoritos |
| `navigation/` | Mi ubicación, ruta con parada, indicaciones, navegación (escritorio, móvil, horizontal) |
| `rally/` | Modo Rally, variante de color, Historial, informe |
| `profile/` | Perfil local, cuenta (entrar, crear, gratis, sincronización, Premium, seguridad) |
| `settings/` | Galería de estilos, 10 temas, ajustes por categoría, editor de mapas |

Datos usados:

- calles, POIs y teselas **reales** de OpenStreetMap, Esri y OpenTopoMap (Buñol);
- búsquedas resueltas con el extracto incluido en el repositorio;
- cuentas ficticias `@atlas.test` en la pila local, borradas al terminar;
- el recorrido del informe se generó con lecturas a lo largo de una ruta real de la demo y lo calculó el propio motor de Atlas (datos de ejemplo).

**No obtenidas (no se han simulado):**

- diálogos de instalación de la PWA del propio navegador (son interfaz del navegador, no de Atlas);
- la página de pago de Stripe Checkout y el portal (son de Stripe; en local se sustituyen por páginas de prueba);
- correos de confirmación;
- el aviso de iOS para girar el teléfono.

### Verificación del manual PDF

- **Revisión página a página.** Las 41 páginas se renderizaron con PDFKit y se revisaron una a una. Se corrigieron tres cosas:
  - símbolos que faltaban en la fuente (ahora con una fuente de respaldo);
  - el capítulo del encabezado;
  - páginas casi vacías al final de cada capítulo.
- **Índice y enlaces.** El índice coincide con la página real de los 16 capítulos; tiene enlaces y marcadores.
- **Ortografía.** Revisada con el corrector de macOS en español.
- **Enlaces de los Markdown.** 99 enlaces y anclas, sin enlaces rotos.

### Verificación de este dossier

- Funciones, rutas de archivos, etiquetas de botones, umbrales y cifras se han comprobado contra el código fuente y las capturas.
- Los comandos de §13 existen en `package.json` y se ejecutaron el 1/12/2026.
- Los resultados de las pruebas son los de la última ejecución completa.
- No contiene credenciales, claves ni datos personales reales.
