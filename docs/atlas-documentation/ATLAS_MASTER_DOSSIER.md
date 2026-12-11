# Atlas · Dossier maestro

> Referencia central del proyecto Atlas. Estado documentado: **1 de diciembre de 2026**, con el estado de publicación revisado el **11 de diciembre de 2026**.
> Fuente de verdad: el código del repositorio (rama `main`). Atlas no tiene cuentas ni servidor propio: **Atlas Cloud** (cuenta, sincronización y Premium) se retiró el 11/12/2026 antes de activarse.
>
> **Cómo leer el estado.** En todo el documento se distingue:
>
> - **Publicado:** está en la web pública `ferrerversion.github.io/Atlas`.
> - **Planificado**, **no implementado** y **descartado.**
>
> Nada de este documento describe funciones que no existan en el código.

Documentos complementarios (misma carpeta):

| Documento | Contenido |
|---|---|
| [ATLAS_FEATURES_CATALOG.md](ATLAS_FEATURES_CATALOG.md) | Catálogo de funciones: dónde está cada una, opciones, dependencias, estado |
| [ATLAS_TECHNICAL_ARCHITECTURE.md](ATLAS_TECHNICAL_ARCHITECTURE.md) | Arquitectura técnica en detalle, con diagramas |
| [ATLAS_ROADMAP.md](ATLAS_ROADMAP.md) | Hoja de ruta: confirmado frente a ideas |
| [ATLAS_MANUAL_DE_USUARIO.md](ATLAS_MANUAL_DE_USUARIO.md) · [PDF](ATLAS_MANUAL_DE_USUARIO.pdf) | Manual para usuarios finales (PDF A4 de 35 páginas, 15 capítulos) |
| [screenshots/](screenshots/) | 41 capturas reales de Atlas (ver §15) |

Otra documentación del repositorio:

- [README](../../README.md)
- [Documentación técnica previa (PDF)](../Atlas-Navegacion.pdf)

---

## Índice

1. Presentación de Atlas
2. Identidad y diseño
3. Funcionalidades completas
4. Sistema de mapas
5. Sistema de navegación
6. Modo Rally
7. Perfil
8. Arquitectura técnica
9. Seguridad y privacidad
10. Funcionamiento offline y PWA
11. Instalación y desarrollo
12. Estado actual del proyecto
13. Roadmap
14. Glosario
15. Anexo: capturas y verificación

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
4. Fiabilidad comprobable: 465 pruebas automatizadas entre unitarias, de integración y de extremo a extremo (§11).

### Filosofía del producto

- **Datos reales o nada.** Si no hay datos de carreteras, Atlas no inventa una ruta: explica el motivo.
- **Local-first.** Todo se guarda en el dispositivo; no hay cuentas ni servidor propio.
- **Descriptivo, no competitivo.** Los informes de recorrido no tienen clasificaciones, récords ni comparaciones, ni muestran límites de velocidad: Atlas no dispone de datos fiables de límites.
- **Nada interrumpe la conducción.** No hay ventanas emergentes durante la navegación, y la simulación se bloquea cuando se detecta que el usuario conduce.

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
| 19 | Exportar recorrido en GPX | Informe de un recorrido guardado | Publicado |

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

---

## 7. Perfil

| Elemento | Estado | Detalle |
|---|---|---|
| **Perfil local** | Publicado | Se abre con el avatar. Nombre o apodo (1–30 caracteres; no tiene que ser real) y foto opcional: se recorta en un círculo y se reduce a 256 × 256 en el navegador (WebP o JPEG, ~120 KB), y se guarda en IndexedDB. Sin correo ni contraseña. El nombre va con las preferencias (`localStorage`). Muestra estadísticas locales: favoritos, recorridos y km guardados |
| **Preferencias** | Publicado | Pestaña Ajustes (§3, catálogo) |
| **Datos locales** | Publicado | Todo en el dispositivo (§10) |

> Atlas **no tiene cuentas**: no pide correo ni contraseña.

---

## 8. Arquitectura técnica

Resumen; el detalle está en [ATLAS_TECHNICAL_ARCHITECTURE.md](ATLAS_TECHNICAL_ARCHITECTURE.md).

| Capa | Tecnología |
|---|---|
| Lenguaje | TypeScript 7 (estricto) |
| Interfaz | React 19, Tailwind CSS 4, Lucide React; rutas con un enrutador propio (`src/app/navigation.ts`) |
| Mapas | Leaflet 1.9, React-Leaflet |
| Estado | Zustand 5 (`useAppStore` persistente, `useNavStore` en memoria, `useRallyStore`) |
| Almacenamiento | localStorage (preferencias), IndexedDB con idb-keyval (caché, recorridos, foto, mapas propios) |
| Compilación | Vite 8, vite-plugin-pwa (Workbox) |
| Pruebas | Vitest, Testing Library, Playwright |
| Calidad | oxlint, `tsc -b`, `npm audit`, escáner de secretos, GitHub Actions |

**Tamaño del código:**

- 19.175 líneas de TypeScript de la app, sin contar las pruebas;
- 7.916 líneas de pruebas en TypeScript (antes de retirar la nube).

### Estructura de carpetas

```
src/
├── app/          App, router (/ y /custom), providers (tema y acento)
├── components/   Interfaz: layout, map, search, navigation, explore, rally, saved,
│                 favorites, profile, settings, themes, customMap, ui
├── features/     Lógica sin interfaz: routing (A*), navigation (progreso, cámara,
│                 rumbo, pacenotes, telemetría, movimiento), osm, geocoding, search,
│                 poi, map, themes, favorites, profile, rally, customMap
├── hooks/        Orquestadores sin interfaz (GPS, rutas, POIs, calles, navegación, Rally)
├── store/        Zustand: useAppStore, useNavStore, useRallyStore
├── data/         Extracto OSM real de Buñol
├── styles/       globals.css, map.css, report.css
├── utils/        Geometría, distancias, HTTP limitado, almacenamiento
└── tests/        Vitest (unitarias, integración, seguridad)
e2e/              Playwright (app y seguridad)
scripts/          Datos OSM, PDF, seguridad (secretos y configuración), capturas del manual
docs/             Documentación (atlas-documentation)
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
```

---

## 9. Seguridad y privacidad

- **Sin cuentas ni servidor propio.**
  - La ubicación se usa solo a petición y nunca se envía.
  - Los datos quedan en el dispositivo, sin cifrar: dependen de la seguridad del dispositivo.
  - Las peticiones a servicios de mapas (OSM, Esri) revelan la zona vista a esos proveedores.
- **Frontend.** CSP estricta (`script-src 'self'`), protección contra la incrustación en otras webs, sin HTML dinámico y datos externos validados.
- **Secretos.** Ninguno en el repositorio ni en el historial (escáner en cada ejecución de CI); `.env` ignorados.
- **CI.** El flujo «Seguridad» (secretos, configuración, lint, tipos, pruebas, auditoría de dependencias, CSP y e2e) bloquea la publicación si falla.
- **Advertencia.** No se afirma que Atlas sea seguro ni esté libre de vulnerabilidades: no ha pasado una auditoría humana independiente.

---

## 10. Funcionamiento offline y PWA

| Aspecto | Comportamiento |
|---|---|
| **Instalación** | PWA con manifiesto (`display: standalone`, nombre «Atlas · Navegación», iconos de 192 y 512 px, *maskable*). Se instala desde el menú del navegador («Instalar aplicación» o «Añadir a pantalla de inicio»). Actualización automática (`autoUpdate`) |
| **Service worker** | Workbox: precarga el código de la app (JS, CSS, HTML, SVG, fuentes latinas). **Teselas**: primero la red, respetando las cabeceras de caché de cada servidor; la copia local (14 días, máx. 3.000) se usa sin conexión o si la red tarda más de 4 s. La demo offline solo se guarda en quien la usa |
| **Almacenamiento local** | `localStorage` → `atlas-nav:prefs` (preferencias, favoritos, perfil, historial de búsqueda). **IndexedDB** → `atlas-nav/kv` (caché de Overpass y mapas propios), `atlas-rally/trips` (recorridos), `atlas-profile/kv` (foto) |
| **Sin conexión funciona** | Abrir la app; el mapa y las teselas ya visitados; la búsqueda entre lugares ya cargados, favoritos e historial; **rutas por calles ya descargadas** (y por la demo offline de Buñol); favoritos; Historial Rally e informes; perfil; ajustes; editor de mapas |
| **Necesita conexión** | Teselas nuevas, buscar lugares nuevos, descargar calles nuevas (Overpass), nombres de un punto (Nominatim) |
| **Recuperación de la conexión** | Las consultas se reintentan al usarlas |
| **Limitaciones** | La primera visita necesita conexión. Sin IndexedDB (algún modo privado) el historial dura solo la sesión. La navegación GPS funciona sin red solo si las calles de la ruta ya estaban cargadas |

---

## 11. Instalación y desarrollo

### Requisitos

- **Node.js ≥ 20** (probado con Node 24) y npm.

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

Todas son opcionales y **públicas**:

| Variable | Para qué |
|---|---|
| `VITE_PHOTON_URL`, `VITE_NOMINATIM_URL`, `VITE_OVERPASS_URLS` | Servidores de mapas alternativos |

### Pruebas

Resultados de la última ejecución completa, el 11/12/2026:

| Comando | Qué prueba | Resultado |
|---|---|---|
| `npm test` | Unitarias e integración (jsdom) | 354 ✓ |
| `npm run test:e2e` | e2e de la app: escritorio y móvil, con CSP | 111 ✓ (1 omitida a propósito) |
| `npm run lint` · `npm run typecheck` | oxlint · TypeScript | sin errores |
| `npm run bench` | Rendimiento del motor (no forma parte de `npm test`) | — |

### Despliegue

- **Web.** GitHub Pages con `.github/workflows/deploy.yml`, que solo publica si pasa el flujo «Seguridad».

### Mantenimiento

- **Datos de demo:** `npm run data:demo` regenera el extracto de Buñol.
- **PDF técnico previo:** `npm run docs:pdf`.
- **Manual** (desde la carpeta del proyecto):
  - `node scripts/docs/capture-manual.mjs` toma las capturas. Necesita `npx vite --port 5173`.
  - `python3 scripts/docs/compress_screenshots.py` las comprime a WebP.
  - `python3 scripts/docs/build_manual_pdf.py` genera el PDF y el Markdown a partir de `scripts/docs/manual_content.py`.
- **Comprobaciones de seguridad:** `node scripts/security/scan-secrets.mjs --history` y `node scripts/security/check-config.mjs`.
- **Dependencias:** Dependabot semanal.

---

## 12. Estado actual del proyecto

Leyenda: **Implementado** = publicado y probado.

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
| Perfil local y ajustes | Implementado | 100 % | — | — |
| Editor de mapas personalizados | Implementado | 85 % | Proyección plana; tramos rectos; la imagen no se superpone al mapa real | Superposición sobre el mapa real (README) |
| PWA y offline | Implementado | 100 % | La primera visita necesita red | — |
| Exportar GPX | Implementado | 100 % | — | — |
| Seguridad (CSP, secretos, CI) | Implementado | 100 % | Sin auditoría humana independiente | — |
| Bicicleta, importar .osm, .pbf y GeoJSON | Pendiente | 0 % | — | README, «Próximas mejoras» |

---

## 13. Roadmap

Detalle en [ATLAS_ROADMAP.md](ATLAS_ROADMAP.md).

- **Corto plazo (recomendado):**
  - prueba en un coche real.
- **Medio plazo (confirmado en el README):**
  - restricciones de giro y perfil de bicicleta;
  - superponer mapas personalizados;
  - importar `.osm`, `.pbf` y GeoJSON.
- **Largo plazo (ideas):**
  - teselas vectoriales (MapLibre);
  - motor de rutas u Overpass propio;
  - Web Worker para zonas grandes.
- **Hecho desde el 1/12:** flujo «Seguridad» en GitHub (correcto), actualizaciones de Dependabot fusionadas y Atlas Cloud retirado.
- **Descartado:** CarPlay; Atlas Cloud y Premium (cuentas, sincronización y pagos).

---

## 14. Glosario

| Término | Significado en Atlas |
|---|---|
| **A\*** | Algoritmo de búsqueda del camino más corto que usa una estimación (heurística) de lo que falta para llegar antes |
| **CSP** | *Content Security Policy*: lista de orígenes desde los que la página puede cargar código y datos |
| **Favorito** | Lugar guardado con un nombre propio |
| **Grafo** | Red de cruces (nodos) y tramos de calle (aristas) sobre la que se calcula la ruta |
| **Heurística haversine** | Distancia en línea recta sobre la esfera terrestre |
| **Historial Rally** | Recorridos que el usuario decide guardar |
| **IndexedDB** | Base de datos del navegador para datos grandes |
| **Local-first** | Todo se guarda en el dispositivo, sin servidor propio |
| **Modo Rally** | Presentación a pantalla completa tipo copiloto, con notas de curvas |
| **Nota (pacenote)** | Indicación de copiloto: dirección, ángulo y clase de curva |
| **Nominatim / Photon** | Servicios de búsqueda sobre los datos de OSM |
| **OSM** | OpenStreetMap, mapa libre y colaborativo |
| **Overpass** | Servicio para consultar datos de OSM por zonas (calles, POIs) |
| **Perfil de velocidades** | Porcentaje del tiempo en movimiento en cada intervalo de velocidad |
| **POI** | Punto de interés (gasolinera, restaurante…) |
| **PWA** | Web que se instala y funciona como una app, también sin conexión |
| **Service worker** | Script del navegador que guarda la app y las teselas para usarlas sin red |
| **Tesela** | Imagen cuadrada del mapa base |
| **Zustand** | Librería de estado de la app |

---

## 15. Anexo: capturas y verificación

### Capturas

41 capturas reales tomadas con `scripts/docs/capture-manual.mjs` (Chromium, servidor de desarrollo, densidad de píxel 2×). Después, `scripts/docs/compress_screenshots.py` las pasa a WebP (calidad 82, ancho máximo de 1600 px): de 67 MB a 6,8 MB, con resolución suficiente para imprimir.

| Carpeta | Contenido |
|---|---|
| `dashboard/` | Inicio (escritorio y móvil), búsqueda, ficha, POIs, menú del mapa, favoritos |
| `navigation/` | Mi ubicación, ruta con parada, indicaciones, navegación (escritorio, móvil, horizontal) |
| `rally/` | Modo Rally, variante de color, Historial, informe |
| `profile/` | Perfil local |
| `settings/` | Galería de estilos, 10 temas, ajustes por categoría, editor de mapas |

Datos usados:

- calles, POIs y teselas **reales** de OpenStreetMap, Esri y OpenTopoMap (Buñol);
- búsquedas resueltas con el extracto incluido en el repositorio;
- el recorrido del informe se generó con lecturas a lo largo de una ruta real de la demo y lo calculó el propio motor de Atlas (datos de ejemplo).

**No obtenidas (no se han simulado):**

- diálogos de instalación de la PWA del propio navegador (son interfaz del navegador, no de Atlas);
- el aviso de iOS para girar el teléfono.

### Verificación del manual PDF

- **Revisión página a página.** Las páginas (41 en la versión con la nube; ahora 35) se renderizaron con PDFKit y se revisaron una a una. Se corrigieron tres cosas:
  - símbolos que faltaban en la fuente (ahora con una fuente de respaldo);
  - el capítulo del encabezado;
  - páginas casi vacías al final de cada capítulo.
- **Índice y enlaces.** El índice coincide con la página real de los 15 capítulos; tiene enlaces y marcadores.
- **Ortografía.** Revisada con el corrector de macOS en español.
- **Enlaces de los Markdown.** 99 enlaces y anclas, sin enlaces rotos.

### Verificación de este dossier

- Funciones, rutas de archivos, etiquetas de botones, umbrales y cifras se han comprobado contra el código fuente y las capturas.
- Los comandos de §11 existen en `package.json` y se ejecutaron el 11/12/2026.
- Los resultados de las pruebas son los de la última ejecución completa.
- No contiene credenciales, claves ni datos personales reales.
