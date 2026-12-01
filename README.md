# Atlas · Navegación

Aplicación web de navegación con **ubicaciones y nombres reales de OpenStreetMap**, motor de rutas **A\*** propio, navegación paso a paso, paradas múltiples y **10 estilos visuales de mapa** (de clásico a cyberpunk, blueprint, arcade o fantasía).

**▶ Pruébala aquí: [ferrerversion.github.io/Atlas](https://ferrerversion.github.io/Atlas/)** · Funciona en ordenador y móvil, y se puede instalar como app.

La originalidad está en la interfaz, los estilos y las funcionalidades. **Ningún nombre geográfico se inventa**: ciudades, calles y establecimientos proceden siempre de OpenStreetMap. Solo en el editor de *mapas personalizados* el usuario puede nombrar libremente sus propios lugares.

---

## Características

- **Búsqueda** de ciudades, municipios, barrios, calles, POIs y coordenadas, con autocompletado, normalización de acentos y sin distinguir mayúsculas. Resultados con nombre real, tipo, dirección, icono y distancia aproximada. Resultados sin duplicados: una estación con sus paradas y andenes del mismo nombre es un solo resultado, y los tipos se etiquetan bien (Municipio, Estación de tren, Parada de autobús, Calle…). Las calles ya cargadas con el mismo nombre en dos pueblos aparecen por separado, cada una en su sitio.
- **Búsqueda por categoría** («gasolineras», «restaurantes cerca»…) y filtros de **POIs reales** (12 categorías) vía Overpass.
- **Mapa interactivo** (Leaflet): zoom con botones, rueda y pellizco, arrastre, centrado en el lugar seleccionado y en tu ubicación (si das permiso), ajuste automático a la ruta, menú contextual («Ruta desde aquí / hasta aquí / Añadir parada / ¿Qué hay aquí?»).
- **Motor de rutas A\*** sobre la red viaria real: sentidos únicos, rotondas, límites de velocidad, modo coche/a pie, ruta más rápida o más corta, evitar autopistas, detección de destinos inaccesibles.
- **Paradas múltiples**: añadir, eliminar, reordenar (botones o arrastrar), invertir; cálculo por tramos y unión sin nodos duplicados; marcadores arrastrables.
- **Medición en tiempo real con el GPS**: en cuanto hay una ruta, cada lectura del dispositivo actualiza lo que queda (distancia, tiempo, llegada), la próxima maniobra, la velocidad, la distancia recorrida y el tiempo de viaje. Indica la calidad de la señal, descarta saltos imposibles del GPS, avisa si te desvías (también si circulas por la calle de la ruta en sentido contrario) y **recalcula la ruta desde tu posición y en tu sentido de marcha** (manteniendo las paradas pendientes). Sin señal (túneles) estima el avance hasta 30 s. La pantalla se mantiene encendida durante la navegación.
- **Cámara de navegación**: el mapa gira para que la dirección de avance quede arriba y se inclina en perspectiva; la flecha marca el rumbo real. Tres vistas: navegación, norte (plana, norte arriba) y libre (arrastrar, girar e inclinar; «Recentrar» o 15 s sin tocar vuelve a la navegación). Ver *Navegación GPS*.
- **Modo Rally**: copiloto digital a pantalla completa para el móvil en horizontal: la próxima curva grande (forma, dirección, ángulo y tipo), la siguiente más pequeña, la distancia con barra de anticipación, la velocidad del GPS y una secuencia de notas («DER 60 Y IZQ 90»). Notas generadas de la geometría real de la ruta. Ver *Modo Rally*.
- **Favoritos con nombre propio** («Casa», «Trabajo»…): se guardan desde la ficha de un lugar, el menú del mapa, una parada de la ruta o la ubicación actual; se buscan, ordenan, editan, mueven y eliminan, se ven en el mapa (o se ocultan) y son destino de una ruta con un toque. Ver *Favoritos*.
- **Navegación en horizontal**: con el teléfono en un soporte, columna lateral compacta (maniobra, la siguiente, velocidad GPS, restante y llegada) y el mapa en el resto, con la cámara centrada en esa zona. Girar el teléfono no reinicia nada.
- **▶ bloqueado al conducir**: la simulación no se puede iniciar mientras se detecta que vas en coche (ver *Detección de conducción*).
- **Informes de recorrido (Modo Rally)**: al finalizar un recorrido, informe con el mapa del trazado GPS real coloreado por velocidad (y la ruta planificada de referencia), el perfil de velocidades por tiempo y las estadísticas (distancia, duración, media total y en movimiento, máxima, tiempo en movimiento y detenido). Se puede guardar con un nombre en el **Historial Rally**. Ver *Informes de recorrido*.
- **Perfil local y Ajustes**: perfil sin cuenta (nombre o apodo y foto, recortada y reducida en el navegador) que se guarda solo en el dispositivo; Ajustes por categorías (apariencia, navegación, GPS y movimiento, datos y almacenamiento, acerca de) que se aplican al momento. Ver *Perfil y ajustes*.
- **Navegación paso a paso** generada a partir de la geometría: giros (suaves, normales, bruscos), cambios de sentido, rotondas («toma la 2.ª salida»), incorporación y salida de autopista, llegada a paradas y destino. Modo navegación con próxima maniobra, distancia al giro, distancia y tiempo restantes, simulación del recorrido, seguimiento GPS y voz (síntesis local del navegador).
- **10 estilos de mapa** con selector, vista previa y persistencia. Cambiar de estilo no toca la búsqueda, la ruta, las paradas, las coordenadas, los nombres ni el grafo.
- **Modo noche** de la interfaz (claro / noche / automático) y mapa nocturno automático opcional.
- **Favoritos, historial y preferencias** persistidos en LocalStorage; datos geográficos cacheados en IndexedDB con caducidad (7 días) y límites (400 consultas, ~200 MB); lo caducado se borra al abrir la app. La red viaria en memoria tiene un tope (50.000 vías): al superarlo se liberan las zonas alejadas de lo que ves y de tu ruta.
- **Mapas personalizados**: carga local de PNG/JPG/WebP, calibración por puntos de referencia, nodos, vías, rutas A* y exportación/importación JSON.
- **Demo offline**: extracto real de OSM (Buñol) incluido en el repositorio.
- Diseño responsive: panel lateral en escritorio, buscador superior y panel inferior deslizable en móvil.

## Documentación

- **[docs/Atlas-Navegacion.pdf](docs/Atlas-Navegacion.pdf)**: guía completa en PDF (uso, estilos, arquitectura, motor A*, datos, pruebas, limitaciones). Se regenera con `npm run docs:pdf` a partir de `docs/documentacion.html`.

## Capturas

![Ruta real Valencia → Buñol](docs/img/ruta-valencia-bunol.jpg)

| Ruta con parada | Navegación en tiempo real | Blueprint |
|---|---|---|
| ![](docs/img/ruta.jpg) | ![](docs/img/navegacion.jpg) | ![](docs/img/ruta-blueprint.jpg) |


Las capturas se pueden regenerar con `node e2e/visual-themes.mjs <carpeta>` (requiere `npx vite preview --port 4173` en marcha): genera una imagen por estilo con teselas reales y una ruta de ejemplo en Buñol.

## Stack

React 19 · TypeScript (estricto) · Vite · Tailwind CSS v4 · React Router · Zustand · Lucide React · Leaflet + React-Leaflet · idb-keyval · Vitest + Testing Library · Playwright · oxlint.

## Requisitos

- Node.js ≥ 20 (probado con Node 24) y npm.
- Conexión a Internet para teselas, búsqueda y descarga de calles (la demo offline funciona sin ella, salvo las teselas).

## Instalación y ejecución

```bash
npm install
npm run dev          # http://localhost:5173
```

### Ubicación del dispositivo (GPS)

- **La ubicación es opcional**: el mapa se abre siempre y se puede buscar y calcular rutas entre dos lugares sin dar permiso. El GPS solo se usa cuando lo pides: al pulsar *Mi ubicación*, *Usar mi ubicación como origen* o *Iniciar* la navegación. Si lo deniegas, se explica cómo activarlo y la app sigue funcionando. Hay un único seguimiento compartido por toda la app.
- **Ahorro de batería**: fuera de la navegación se usa la ubicación de precisión normal; el GPS de alta precisión (lecturas cada segundo) solo mientras navegas.
- **Mi ubicación** (botón de diana en los controles del mapa, resaltado cuando el seguimiento está activo): vuelve a centrar el mapa en tu posición.
- **Usar mi ubicación como origen** (icono junto al campo *Origen* en la pestaña Ruta). Al pulsar **Ir aquí**, si la ubicación ya está activa se usa como origen; si no, el panel indica que falta el punto de partida y ofrece *Salir desde mi ubicación* (la ubicación solo se pide al pulsarlo).
- **Seguir mi ubicación GPS** en el modo navegación: la posición se proyecta sobre la ruta para avanzar las indicaciones.

La ubicación nunca se envía a ningún servidor. Los navegadores solo la permiten en **HTTPS o `localhost`**: en el ordenador basta `npm run dev`; para probarla **desde el móvil** en la misma red wifi:

```bash
npm run dev:movil    # https://<IP-del-ordenador>:5173 (certificado autofirmado)
```

Abre la URL «Network» en el móvil, acepta el aviso del certificado y concede el permiso de ubicación.

## Build

```bash
npm run build        # tsc -b + vite build → dist/
npm run preview
```

## Tests

```bash
npm test             # Vitest: 347 tests unitarios y de integración
npm run bench        # Benchmarks con una ciudad sintética de 45.000 vías (no forman parte de npm test)
npx playwright install chromium   # solo la primera vez
npm run test:e2e     # Playwright: 102 pruebas (51 escenarios en escritorio y móvil; el recorrido de 75 s en tiempo real, solo en escritorio), sin red
npm run lint         # oxlint
```

> En macOS, si la pantalla entra en reposo Chromium deja de emitir `requestAnimationFrame` y los e2e se ralentizan o fallan. Ejecútalos con `caffeinate -dis npm run test:e2e`.

Cobertura de los tests: A* (ruta directa, varios tramos, óptima frente a alternativa, sentido único, inalcanzable, nodo inexistente, grafo vacío, varios caminos, geometría, distancia, tiempo, reconstrucción, ausencia de ciclos), construcción del grafo desde OSM, instrucciones (giros, rotondas, autopistas, curvas sin aviso, bifurcaciones, giros pegados, calles reales de Buñol), rumbo y cámara (recta, curva, giro, parado en un semáforo, GPS impreciso, pérdida de señal), desvíos y recálculo según el sentido de la marcha, avisos por voz, multi-parada, progreso de navegación, planificación de descargas, búsqueda y normalización, adaptadores Photon/Nominatim, temas (contraste ≥ 4,5:1 del color de acento en los 10 temas, claro y oscuro), store (cambiar tema no borra ruta), persistencia (el GPS y la navegación no escriben en el navegador ni repintan la app), uso sin ubicación, calibración de imágenes, limitador de peticiones y componentes de UI.

## Rendimiento

**Medición con los servicios reales** (26/11/2026, Chromium, ruta Valencia → Buñol de 40 km, ubicación en Valencia). Overpass es un servicio público y su respuesta varía muchísimo según la carga del momento, así que cada cifra es una ejecución concreta:

| | Tiempo hasta ver la ruta (cada cifra, una ejecución) | Datos de Overpass durante la ruta |
|---|---|---|
| Versión anterior (misma consulta en paralelo en varios espejos a los 6 s) | 30 s, 38 s, 42 s, 43 s, 90 s | 13-17 MB |
| Espejos estrictamente de uno en uno | 72 s, 76 s, 112 s, 157 s | 7-13 MB |
| **Versión actual** (de uno en uno + un único respaldo a los 15 s) | 57 s, 62 s, 115 s, 163 s | 13 MB |

La ruta fue de 30-33 min y 39-41 km en todas las ejecuciones (31 min y 40 km en todas las de la versión actual). En esas mediciones `overpass-api.de` respondía 502 a casi todo, `overpass.private.coffee` se quedaba colgado y `maps.mail.ru` daba algún 504: el tiempo lo marca el estado de los servidores públicos. Lanzar menos consultas duplicadas es más respetuoso con ellos, pero con servidores saturados la ruta tarda más que antes. La solución de fondo es un motor de rutas o un Overpass propios (ver *Limitaciones*).

**Medición con servicios simulados** (mismo extracto real de Buñol, sin red, versión anterior frente a la actual):

| | Antes | Ahora |
|---|---|---|
| Consultas Overpass al abrir la app (8 s) | 11 (9 de la zona de 200 km) | **0** |
| Teselas pedidas al abrir la app (8 s) | 720 | **54** |
| Consultas Overpass en una ruta corta dentro de Buñol | 14 (11 de la zona de 200 km, 2 anillos de 5 km, 1 corredor) | **4** (solo calles cercanas) |
| Uso del GPS al abrir la app | sí (obligatorio) | **no** (solo si lo pides) |
| Escrituras en localStorage con 20 lecturas del GPS | 60 | **0** |
| Escrituras en localStorage en 3 s de simulación | 362 | **0** |

Cómo:
- **Descargas en paralelo**: los trozos de red viaria (corredor, calles cercanas, anillos de acceso) se piden de 2 en 2, el más pesado primero.
- **Precarga**: al elegir una parada se empiezan a bajar sus calles antes de tener la ruta.
- **Sin duplicados**: si la misma consulta ya está en curso, se reutiliza.
- **PWA / service worker**: la app y las teselas ya vistas se guardan en el dispositivo (14 días). La web se puede instalar como app y el mapa ya visitado funciona sin conexión.
- **Librerías en paquetes propios** (React, Leaflet, router), que se cachean entre versiones; **conexiones anticipadas** (*preconnect*) a los servidores de teselas y búsqueda.
- **Menos esperas**: buscador 180 ms (0 si ya está en caché), carga de calles y POIs 400 ms.
- **Búsqueda en dos fases**: coordenadas, categorías, favoritos, historial y calles ya cargadas aparecen al instante; el servidor completa después.
- **Clic en el mapa instantáneo**: el punto se usa al momento y su nombre real (Nominatim) se rellena cuando llega, sin recalcular.
- **Rejilla de celdas compartida**: la carga del mapa, la precarga de paradas y las rutas reutilizan las mismas celdas de calles (nunca se piden dos veces).
- **Overpass**: se recuerda entre visitas el último servidor que respondió y se empieza por él; los demás espejos solo se prueban si ese falla.
- **Movimiento fluido**: la posición se anima fotograma a fotograma entre lecturas del GPS y el mapa la acompaña sin tirones.
- **Mapa precargado alrededor de la pantalla**: un anillo extra de teselas y 600 m de calles de margen; también carga mientras se arrastra.
- **Ruta provisional**: en cuanto los datos llegados permiten una ruta real se muestra, y se afina al terminar la descarga. Al elegir una parada se precargan solo sus calles cercanas (el anillo de acceso de 5 km se descarga únicamente si la ruta resulta ser larga); como mucho 2 consultas reales a Overpass a la vez.
- **Sin descargas de fondo masivas**: no se precarga ninguna zona alrededor del usuario ni un corredor alrededor de la ruta (versiones anteriores lo hacían: unas 15 consultas Overpass pesadas y ~300 teselas por capa en cada visita). Solo se descarga lo que se ve o lo que necesita la ruta.
- **Estado separado**: el GPS, la medición en vivo y el avance de la navegación viven en un store propio que nunca se guarda en el navegador; las preferencias solo se escriben cuando cambian. Cada proceso sin interfaz (rutas, POIs, calles, navegación) va en su propio componente, así una lectura del GPS no repinta el mapa ni los paneles.
- **Arranque**: pantalla inicial en el propio HTML, estilos y registro de la PWA que no bloquean el pintado, paneles secundarios y modo navegación descargados aparte (precargados en reposo) y teselas sin fundido.

Para medirlo: `npx vite preview --port 4173` y `node scripts/perf-ux.mjs` (servicios simulados con latencias realistas).

**Motor con una ciudad grande** (`npm run bench`: ciudad sintética de 150×150 cruces, 45.000 vías y 67.000 aristas, con la forma de los datos de OSM; Node en un Mac, en un móvil cuenta de 4 a 6 veces más):

| | Antes | Ahora |
|---|---|---|
| Añadir 100 vías y obtener el grafo | 139 ms (se reconstruía entero) | **2,4 ms** (incremental) |
| Ajustar una parada a la calle más cercana | 5 ms (recorría todas las aristas) | **0,04 ms** (índice espacial) |
| A* de esquina a esquina (29,5 km) | 18 ms | 20 ms |
| Construir el grafo entero de golpe | 155 ms | 185-215 ms |

El grafo es **incremental**: al llegar vías nuevas solo se procesan esas y las ya cargadas que pasan por un cruce nuevo (un test comprueba que el resultado es idéntico a construirlo de cero, en cualquier orden). Construirlo entero cuesta algo más que antes por el índice y la contabilidad, pero solo ocurre tras liberar memoria. El mapa **solo dibuja las vías de la zona visible** y una pantalla de margen: con 45.000 vías cargadas, el JavaScript al alejar, arrastrar y acercar baja de ~315 ms a ~125 ms y desaparecen las tareas largas. El coste de los temas con resplandor (filtros CSS `drop-shadow`) se resolvió en la revisión de temas: ver *Sistema de temas*.

Web Worker: evaluado y **no** implementado por ahora; con estos tiempos lo que queda en el hilo principal durante una ruta es A* (≈20 ms aquí) y obligaría a duplicar la red viaria en memoria (el mapa y la búsqueda también la usan).

## Accesibilidad e interfaz

- Pestañas con el patrón WAI-ARIA: flechas, Inicio y Fin para cambiar; solo la activa entra en el orden de tabulación; el panel indica a qué pestaña pertenece.
- Zona táctil del asa del panel móvil de 44 px; los textos informativos en gris sobre fondo claro cumplen el contraste mínimo (4,5:1).
- Mientras se calcula una ruta se muestra el tiempo transcurrido y, a partir de 20 s, que los servidores públicos de OpenStreetMap van lentos (sin pedir que se repita).
- En la simulación se muestra la velocidad estimada del tramo (no la media multiplicada por 8) y la etiqueta *Simulación ×8*.

## Navegación GPS

Un único bucle por fotograma (`NavigationCamera.tsx`) decide la posición mostrada, el rumbo de la flecha, el giro y la inclinación del mapa y si la vista te sigue: así la cámara, la ruta recalculada y las instrucciones nunca se contradicen.

- **Rumbo** (`heading.ts`): se distinguen orientación del dispositivo (brújula, no se usa: en un coche el móvil va en cualquier posición), rumbo del GPS (solo en marcha y con buena precisión), dirección real del desplazamiento y dirección de la ruta. Si el movimiento coincide con la ruta se usa la tangente de la ruta (estable); si no, manda el movimiento. Parado se conserva el último rumbo (el mapa no gira en un semáforo). El giro se suaviza y su velocidad está limitada.
- **Cámara** (`camera.ts`): el contenedor del mapa se transforma con `perspective · rotateX · rotateZ` y se agranda lo justo para cubrir la pantalla; los clics, el arrastre y el zoom se traducen con la homografía inversa (exacta también inclinada). El bucle solo corre mientras algo cambia.
- **Desvíos** (`liveTracking.ts`): tolerancia según la precisión, histéresis para volver a la ruta, lecturas imprecisas que no cuentan como desvío, sentido contrario detectado tras varias lecturas y recálculo tras 3 lecturas y 6 s (o 60 m recorridos fuera de la ruta), con 15 s de espera entre recálculos.
- **Recálculo** (`routeService.ts`): el origen GPS lleva tu rumbo; el ajuste a la vía prefiere la calle por la que circulas y A* penaliza dar la vuelta (ver *Algoritmo A\**). La primera instrucción dice «Continúa por…» o, si no hay alternativa, «Da la vuelta cuando sea posible».
- **Voz** (`navigationProgress.ts`): aviso previo con antelación según la velocidad (~25 s), aviso al llegar (~7 s, encadenando la siguiente si va pegada), «Continúa durante 2 km» tras cada maniobra; nada se repite ni se anuncia una maniobra ya hecha.

## Modo Rally

Se activa con el botón de la bandera durante la navegación y se sale con ✕ (vuelve la navegación normal tal cual). Usa la misma ruta, el mismo avance, la misma medición GPS y los mismos recálculos: solo cambia la presentación (`components/rally/RallyHUD.tsx`).

- **Notas de copiloto** (`features/navigation/pacenotes.ts`): en cada vértice de la geometría OSM se mide el cambio de rumbo; los vértices consecutivos que giran al mismo lado (sin huecos de más de 30 m) forman una curva, con su ángulo total y su radio (arco / ángulo). Menos de 20° no se canta. Las maniobras de la ruta (giros en cruces, rotondas, incorporaciones, salidas, cambio de vía, paradas, llegada) salen de las instrucciones y absorben la curva de la geometría en ese punto. Dos notas a menos de 40 m se encadenan («DER 60 Y IZQ 90»).
- **Clase de curva**: por el ángulo (muy suave < 35°, suave < 60°, media < 90°, cerrada < 120°, muy cerrada < 150°, horquilla) y por el radio cuando la geometría lo permite medir; se toma la más suave de las dos (una curva larga y abierta de 160° no es una horquilla). Los ángulos se redondean (de 5 en 5 hasta 45°, luego de 15 en 15) y se marcan «≈» si salen de una sola esquina.
- **Velocidad** (`telemetry.ts`): la del GPS (o derivada de las lecturas); «—» si la última lectura tiene más de 5 s o precisión peor que 50 m; 0 por debajo de 3 km/h. La media solo con ≥ 1 min y ≥ 300 m medidos. En simulación se indica que es simulada. No hay límite de velocidad (Atlas no tiene datos fiables).
- **Recálculo**: fuera de la ruta o recalculando no se muestra ninguna nota vieja («FUERA DE RUTA · Recalculando»); con la ruta nueva, las notas se generan de nuevo.
- **Pantalla**: en un móvil se pide pantalla completa y orientación horizontal; si el navegador no lo permite (iOS), un aviso pide girar el teléfono y la interfaz se apila en vertical. Distribución propia para horizontal (velocidad · curva actual · siguiente y datos), reducida en teléfonos pequeños y ampliada en tablets. Pantalla limpia (solo curva, velocidad y distancia), colores Rally Red / Yellow / Blue / Monochrome y modo nocturno, que se recuerdan.

## Detección de conducción

`features/navigation/motion.ts`: máquina de estados `stationary` · `moving` · `driving` · `gps-unavailable` sobre las lecturas que la navegación ya recibe (sin permisos nuevos ni GPS extra). Usa la **mediana** de la velocidad en una ventana de 12 s (la del dispositivo si es fiable; si no, la del desplazamiento real), descarta lecturas con precisión peor que 50 m y exige 3 lecturas válidas. Umbrales configurables (`MOTION_CONFIG`): parado < 3 km/h, caminar < 9 km/h, correr o bici hasta 25 km/h, vehículo desde 25 km/h sostenidos (o picos de 40 km/h). Para entrar en «conduciendo» deben pasar 8 s; para salir: 90 s parado (semáforos, atascos), 30 s caminando, o 60 s sin señal (túneles), tras lo que pasa a un estado neutral que no bloquea nada. El tráfico lento no cuenta como caminar.

Mientras se conduce, el botón ▶ (simular el recorrido, el único «Play» de Atlas) queda deshabilitado con un candado y un aviso; si ya había una simulación en marcha, se detiene y manda el GPS. «Iniciar» la navegación y el resto de controles siguen disponibles siempre.

## Favoritos

`features/favorites/favorites.ts`: cada favorito tiene id, nombre propio (obligatorio, ≤ 40 caracteres), latitud, longitud, dirección opcional, fecha de creación y de modificación. Se guardan con las preferencias en `localStorage` (solo cuando cambian; nunca en el estado del GPS) y se validan al cargar: los dañados se descartan sin afectar al resto, y los favoritos antiguos (un lugar con estrella) se migran con su nombre. Un nombre repetido se avisa y hay que confirmarlo. «Cambiar ubicación» muestra una mira en el centro del mapa: se mueve el mapa y se guarda. Los marcadores usan el acento del tema y solo muestran el nombre con zoom ≥ 15; se pueden ocultar.

## Informes de recorrido

- **Registro** (`hooks/useRallyRecorder.ts`, `store/useRallyStore.ts`): empieza al activar el Modo Rally en una navegación, con las lecturas reales del GPS (nunca la simulación). Sigue al volver a la navegación normal; «REC» lo pausa (el tiempo en pausa no cuenta). Salir de la navegación lo deja «sin terminar» (ni informe automático ni pérdida); perder el GPS solo deja un hueco anotado. El recorrido en curso se guarda en IndexedDB por bloques de 600 lecturas, así que se recupera si se cierra la app.
- **Cálculo** (`features/rally/tripStats.ts`, configuración en `features/rally/config.ts`): se descartan las lecturas con precisión peor que 50 m, los saltos de posición imposibles (> 400 km/h) y las velocidades con aceleraciones incoherentes (> 1,3 g); un hueco de más de 15 s no suma distancia y se anota. Cada lectura pesa la mitad del intervalo hasta la anterior y la siguiente (con tope de 5 s), así que las lecturas irregulares cuentan lo que duran. Media total = distancia / duración; media en movimiento = distancia / tiempo en movimiento (≥ 3 km/h). La máxima es la mayor velocidad sostenida en dos lecturas seguidas fiables (precisión ≤ 25 m): un pico aislado no cuenta, una velocidad alta mantenida sí. El perfil es el porcentaje del **tiempo** en movimiento en cada intervalo (configurables), con un decimal y repartiendo el redondeo para que sume 100,0. Con datos insuficientes (menos de 20 lecturas válidas, menos de 1 min en movimiento o menos del 60 % válidas) no se muestran ni el perfil ni las velocidades, solo un aviso. 10 h de lecturas se calculan en ~15 ms.
- **Informe** (`components/rally/TripReport.tsx`): mapa oscuro (Esri Dark Gray) con el trazado real por colores, la ruta planificada en discontinuo, inicio y fin; perfil de velocidades; tarjetas; calidad de los datos. Es descriptivo: sin clasificaciones ni récords.
- **Historial Rally** (`features/rally/tripStore.ts`, pestaña Guardado): solo los recorridos que el usuario guarda, con su nombre, en IndexedDB (almacén propio `atlas-rally`): un índice ligero para la lista y el informe completo aparte (estadísticas y trazado simplificado a ≤ 2 000 puntos, ~70 KB para 10 h), nunca en localStorage. Se busca por nombre, se ordena por fecha, se abre, se renombra y se elimina. Todo lo leído se valida: un registro dañado se ignora.

## Perfil y ajustes

- **Perfil** (`features/profile/`, `components/profile/`): se abre con el avatar de la cabecera. Sin cuentas, correo, contraseña ni servidor: un id local, el nombre (obligatorio, hasta 30 caracteres, no tiene que ser real), la fecha de creación y la de modificación. El nombre va con las preferencias en `localStorage` (`atlas-nav:prefs`). La foto se elige del dispositivo, se encuadra en un círculo (arrastrar y zoom), se recorta y se reduce en el navegador a 256 × 256 (WebP o JPEG, objetivo ≤ 120 KB) y se guarda como imagen en IndexedDB (`atlas-profile`), nunca en localStorage ni como enlace a la galería. Si el navegador borra la foto, el perfil lo indica y deja elegir otra; un perfil dañado se descarta y se puede crear otro. Las estadísticas del perfil salen solo de datos locales (favoritos y recorridos guardados). No hay cifrado.
- **Ajustes** (`components/settings/SettingsPanel.tsx`): apariencia (tema claro, oscuro o automático, estilo del mapa, etiquetas, mapa nocturno, color y modo nocturno del Modo Rally), navegación (vista al navegar, zoom, volver a seguir automáticamente, indicaciones adicionales, voz, medio de transporte, tipo de ruta, evitar autovías, pantalla limpia y mapa del Modo Rally), GPS y movimiento (alta precisión al navegar, bloqueo del ▶ al conducir), datos (favoritos, recorridos y su espacio, uso total; borrar recorridos o favoritos y restablecer ajustes, siempre con confirmación y sin tocar el perfil) y acerca de (versión de package.json, commit y fecha de compilación, fuentes y licencias de los datos). El color de la interfaz sigue al estilo del mapa: no hay un selector aparte.

## Arquitectura

```
src/
├── app/            App, router, providers (modo claro/noche)
├── components/     Interfaz (sin lógica de negocio)
│   ├── layout/     AppShell, Sidebar, MobileNavigation, pestañas
│   ├── map/        MapView, capas temáticas, RoadLayer, StreetLabels, RouteLayer, marcadores, controles
│   ├── search/     SearchBar, PlaceAutocomplete, SearchResults
│   ├── navigation/ RoutePanel, WaypointList, RouteSummary, NavigationInstructions, NavigationHUD
│   ├── explore/    Ficha del lugar y POIs
│   ├── themes/     Galería y vistas previas
│   ├── customMap/  Editor de mapas personalizados
│   └── ui/         Botones, controles, toasts
├── features/       Lógica independiente de la UI
│   ├── routing/    graph.ts, astar.ts, routeInstructions.ts, routeService.ts, routeTypes.ts
│   ├── geocoding/  Proveedores Photon / Nominatim (intercambiables)
│   ├── search/     Búsqueda combinada, local y por categorías
│   ├── osm/        Overpass, almacén de red viaria, datos demo
│   ├── poi/        Categorías y parseo de POIs
│   ├── navigation/ Progreso de navegación
│   ├── map/        Proveedores de teselas, utilidades de marcadores
│   ├── themes/     Tipos, registro y un archivo por tema
│   └── customMap/  Calibración afín, persistencia y exportación
├── data/           Extracto OSM real (Buñol) para modo offline y tests
├── hooks/          Cálculo de rutas, carga de POIs/calles, GPS, navegación, búsqueda
├── store/          Estado global (Zustand + persistencia parcial)
├── styles/         globals.css (Tailwind) y map.css (efectos, marcadores)
├── utils/          Distancias, geometría, HTTP limitado, almacenamiento
└── tests/          Vitest
e2e/                Playwright
scripts/            Descarga de extractos OSM
```

Separación clave: **UI** (`components/`), **datos geográficos** (`features/osm`, `data/`), **motor de rutas** (`features/routing`, puro y testeado), **servicios externos** (`geocoding`, `overpassService`), **estilos** (`features/themes`) y **datos personalizados** (`features/customMap`).

## Algoritmo A*

1. **Grafo** (`graph.ts`): las vías OSM (`highway=*`) se dividen en las intersecciones (nodos compartidos por varias vías) y, en vías largas, cada ~250 m para mejorar el ajuste. Cada arista conserva la geometría completa, el nombre/ref real, el tipo de vía y la velocidad (`maxspeed` o valor por defecto por tipo). Las vías de doble sentido generan dos aristas dirigidas; `oneway=yes/-1`, rotondas y autopistas solo una. **Restricciones de acceso** con la jerarquía de OSM: manda la etiqueta más específica (en coche `motorcar` > `motor_vehicle` > `vehicle` > `access`; a pie `foot` > `access`). Así una zona peatonal con `access=no` + `foot=yes` se puede recorrer a pie, y una calle con `access=no` + `motor_vehicle=yes`, en coche.
2. **Ajuste a la red**: cada parada se proyecta sobre el **punto exacto** de la calle más cercana (máx. 1,5 km) y el tramo se parte con un nodo temporal, así la ruta sale de donde estás en cualquier sentido permitido. En coche se usan también los **caminos** (`highway=track`) sin restricción de acceso, a velocidad baja (12-30 km/h según su firmeza), porque son el acceso habitual a casas de campo y urbanizaciones.
3. **Tiempo realista** (`travelTime.ts`): en cada vértice se estima el radio de la curva y su velocidad cómoda, v = √(2,6 m/s² · R); entre curvas se acelera a 1,2 m/s² y se frena a 2 m/s², así una carretera de montaña limitada a 90 sale a ~50 km/h de media y una autovía a ~110. Cada giro, rotonda o incorporación suma unos segundos. Ejemplo real: Buñol → Yátova pasa de 7,9 min (solo límites) a 10,5 min; Valencia → Buñol, de 29 a 31 min.
4. **Búsqueda** (`astar.ts`): montículo binario, coste = tiempo realista o distancia; heurística = distancia haversine al destino (dividida por la velocidad máxima del grafo en modo «más rápida»), que nunca sobreestima → ruta óptima. Conjunto cerrado y descarte de entradas obsoletas → sin bucles infinitos. En coche, volver por donde se ha venido en un cruce cuesta 40 s y, si se conoce el rumbo (recálculo en marcha), salir en sentido contrario cuesta 60 s: son penalizaciones, no prohibiciones (si no hay alternativa razonable, la ruta da la vuelta y lo dice). Devuelve `RouteResult` con nodos, aristas, distancia, tiempo y geometría, o un error tipado (`empty-graph`, `node-not-found`, `unreachable`, `limit-exceeded`).
5. **Instrucciones** (`routeInstructions.ts`): se anuncia una maniobra solo si hay una **decisión** en el cruce. Se comparan el ángulo de la salida elegida con el de las demás salidas reales (sin contar garajes ni aparcamientos): seguir por la opción claramente más recta no es una maniobra aunque la vía haga curva; dos salidas casi rectas son una bifurcación («mantente a la izquierda»); lo demás, un giro. Los cambios de nombre solo se anuncian al pasar a otra carretera o tipo de vía; dos giros a menos de 22 m son uno; los trocitos de anillo de pocos metros no son rotondas; dos rotondas pegadas, un aviso. En 203 rutas reales de Buñol: de 12,9 a 7,6 instrucciones por ruta.
6. **Descarga de datos** (`routeService.ts`): trayectos cortos → todas las calles del área. Trayectos largos → por trozos con caché propia: calles de coche a 1 km de cada parada, un **anillo de acceso** de 5 km (secundarias, terciarias y sin clasificar, que son las que unen cada núcleo con las autovías) y un corredor de vías principales. Si aun así las paradas no conectan, el corredor se amplía un nivel. Ejemplo real: Buñol solo enlaza con la A-3 por la CV-425, a ~2,7 km del centro; sin el anillo, la ruta Valencia→Buñol daba un rodeo de 46 km por Chiva en lugar de los 40 km reales. Si la zona ya está cargada no se vuelve a pedir. A pie se descargan todas las calles y caminos, pero solo a lo largo de cada tramo (con un margen del 10 % de su longitud, entre 600 m y 1,5 km); si no conectan, el margen se amplía una vez. Las celdas se piden por bloques de como mucho 6×6 (~10 × 8 km) y nunca se recortan. Si alguna descarga falla, la ruta se calcula con lo que llegó y se marca como **aproximada** en el resumen.

Si no hay datos de carreteras, **no se inventa una ruta**: se informa del motivo.

## Fuentes cartográficas

| Uso | Servicio | Notas |
|---|---|---|
| Autocompletado | [Photon](https://photon.komoot.io) (komoot, datos OSM) | Diseñado para búsqueda mientras se escribe. Antirrebote 220 ms, mín. 3 letras, caché. |
| Búsqueda completa y geocodificación inversa | [Nominatim](https://nominatim.org) (OSMF) | [Política](https://operations.osmfoundation.org/policies/nominatim/): **máx. 1 petición/s**, sin autocompletado → solo al pulsar Enter o elegir un punto del mapa. |
| Red viaria y POIs | [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) | Como mucho 2 consultas a la vez y 0,6 s entre inicios, caché IndexedDB de 7 días, zonas acotadas. Los espejos se prueban **de uno en uno**: si uno falla se pasa al siguiente. Única excepción: si no ha respondido en 15 s (30 s en consultas grandes) se lanza **un solo respaldo** en otro espejo y gana el primero que responda (nunca más de 2 servidores a la vez por consulta). Tiempo máximo por servidor: 25 s (60 s en consultas grandes). Los que responden 429/5xx se reintentan hasta 2 veces (a los 4 s y a los 8 s). |
| Teselas | OpenStreetMap estándar, Esri (World Imagery, Light/Dark Gray Canvas), OpenTopoMap | Ninguna requiere clave API. Los basemaps de CARTO pasaron a exigir clave y no se usan. |

### Configurar fuentes alternativas

Crea un `.env.local`:

```bash
VITE_PHOTON_URL=https://mi-photon.example.org
VITE_NOMINATIM_URL=https://mi-nominatim.example.org
VITE_OVERPASS_URLS=https://mi-overpass.example.org/api/interpreter,https://overpass.private.coffee/api/interpreter
```

Para teselas, añade un proveedor en `src/features/map/tileProviders.ts` y referéncialo desde un tema. Para otro geocodificador, implementa la interfaz `GeocodingProvider` (`geocodingService.ts`) y asígnalo en `geocoding`.

### Trabajar con datos locales

```bash
npm run data:demo                                   # Buñol (por defecto)
node scripts/fetch-osm-extract.mjs "Nombre" s,w,n,e # otra zona (bbox pequeño)
```

Genera `src/data/demoRoads.json`, `demoPOIs.json` y `demoCity.json` con datos reales. En la app: *Ajustes → Cargar demo offline*.

## Licencias y atribuciones

- Datos: **© OpenStreetMap contributors**, [ODbL 1.0](https://www.openstreetmap.org/copyright). El extracto de `src/data/` está bajo ODbL.
- Teselas OSM: [Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/) (uso ligero, atribución obligatoria).
- Esri World Imagery / Canvas: © Esri y proveedores (Maxar, Earthstar Geographics, HERE, Garmin…), según los términos de Esri.
- OpenTopoMap: CC-BY-SA, © OpenTopoMap, SRTM.
- Photon: © komoot (datos OSM). Nominatim: © OSMF.
- Fuentes tipográficas (Inter, Orbitron, Press Start 2P, JetBrains Mono, Cinzel, Caveat): SIL Open Font License, servidas localmente con @fontsource (sin peticiones a Google Fonts).

La atribución se muestra siempre en el mapa y en *Ajustes → Fuentes y licencias*.

## Sistema de temas

Cada tema (`src/features/themes/themes/*.ts`) define: colores (fondo, agua, parques, edificios, calles, autopistas, etiquetas, acento; los usa también la vista previa de la galería), tipografía (familia, tamaño, peso, mayúsculas, espaciado), nivel de detalle, capa base y de etiquetas (proveedor, filtro CSS, opacidad, zoom máximo, pixelado), capa vectorial propia por clase de vía (color, grosor, discontinuidad, carcasa), nodos visibles, etiquetas de calle propias, estilo de ruta (color, carcasa, animación, resplandor), forma de marcador, estilo de POI y efectos (resplandor, animaciones, scanlines, rejilla, viñeta, papel).

| Estilo | Base | Rasgos |
|---|---|---|
| Clásico | OSM | Familiar y legible |
| Satélite | Esri World Imagery | Calles OSM superpuestas, etiquetas opcionales |
| Oscuro Premium | Esri Dark Gray | Autopistas ámbar, ruta cian con resplandor |
| Minimalista | Esri Light Gray | Gris, sin decoración |
| Cyberpunk | Dark Gray recoloreado | Neón magenta/cian, ruta animada, Orbitron, scanlines |
| Blueprint | Dark Gray azulado | Trazos técnicos, rejilla, intersecciones, monoespaciada |
| Retro Arcade | Teselas pixeladas | Colores intensos, iconos y tipografía de 8 bits |
| Fantasía | OpenTopoMap sepia | Relieve real, caminos a tinta, papel, sellos de lacre |
| Topográfico | OpenTopoMap | Curvas de nivel y relieve para rutas por montaña |
| Dibujo a mano | Esri Light Gray tenue | Trazos a lápiz, papel, rotulación manuscrita |

**Temas fusionados** (eran casi iguales a otro o perjudicaban la navegación): Mundo abierto → Clásico, Vintage → Fantasía, Blanco y negro → Minimalista, Holográfico → Cyberpunk y Caótico (colores que mutaban sin parar) → Clásico. Quien tuviera guardado uno de ellos pasa automáticamente a su equivalente.

**Rendimiento de los efectos**: el resplandor de las calles y de la ruta se dibuja como una línea ancha y translúcida (no con filtros CSS `drop-shadow`, que se recalculaban en cada fotograma al mover el mapa) y la ruta animada se detiene durante la navegación. Los efectos se desactivan con `prefers-reduced-motion`.

### Cómo añadir un estilo

1. Crea `src/features/themes/themes/miTema.ts` con `defineTheme({...})` (usa otro tema como plantilla).
2. Añádelo al array `THEMES` de `themeRegistry.ts`.
3. `npm test` valida automáticamente ids únicos, colores, proveedores y que sea distinto de los demás.

## Cómo añadir puntos de interés

Añade una entrada a `POI_CATEGORIES` en `src/features/poi/poiTypes.ts` con: id, etiquetas, icono (regístralo en `src/features/map/icons.ts`), color, selectores Overpass, palabras clave de búsqueda, radio y función `matches(tags)`. Los POIs siempre se descargan de OSM; los que no tienen nombre se muestran como «(sin nombre en OSM)».

## Cómo cambiar de ubicación

Busca cualquier lugar (p. ej. «Valencia», «Buñol», «Madrid», «Barcelona») o arrastra el mapa. Al acercarte (zoom ≥ 15) se descargan automáticamente las calles reales de la zona (desactivable en Ajustes) o con el botón de descarga. Las rutas descargan lo necesario por sí solas.

## Mapas personalizados

Ruta `/custom` (Ajustes → *Abrir editor de mapas*):

1. Carga una imagen PNG/JPG/WebP (se lee con `FileReader`, **nunca sale del navegador**; máx. 15 MB, 8192 px por lado y 40 megapíxeles).
2. **Calibrar**: pulsa puntos reconocibles y escribe sus coordenadas. Con 2 puntos se calcula una semejanza (escala + rotación + traslación); con 3 o más, una transformación afín por mínimos cuadrados con su error medio. Sin referencias puedes fijar escala (m/píxel) y rotación manuales.
3. **Nodos**: clic para crear intersecciones y nómbralas libremente.
4. **Vías**: pulsa dos nodos para conectarlos (nombre, tipo, velocidad, sentido único).
5. **Ruta**: elige origen y destino → A* con instrucciones.
6. **Exportar** a JSON (opcionalmente con la imagen) e importarlo después. Se autoguarda en IndexedDB (los mapas propios nunca se borran solos). Al importar se valida todo el archivo (máx. 30 MB, 5.000 nodos y 20.000 vías, coordenadas posibles) y la imagen solo se acepta incrustada en el propio archivo (PNG, JPG o WebP), nunca como dirección externa.

Limitaciones: proyección plana local (precisa para zonas de pocos km); las vías son tramos rectos entre nodos; la imagen calibrada no se superpone aún sobre el mapa real.

## Limitaciones

- **El cálculo de rutas descarga la red viaria en vivo desde Overpass**, un servicio público gratuito: con el servidor saturado una ruta puede tardar decenas de segundos (ver *Rendimiento*). Overpass, Photon, Nominatim y las teselas tienen políticas de uso ligero; la app limita sus consultas, pero para uso intensivo hay que desplegar instancias propias (o un motor de rutas en servidor).
- El autocompletado (Photon) solo conoce el nombre oficial local de OSM (p. ej. «València») y no admite el español. Al elegir un municipio, región o país se consulta una vez su nombre en español de OSM (`name:es`, con Nominatim `/lookup`) y se recuerda: la ficha y las búsquedas siguientes muestran «Valencia». La primera lista, antes de elegir, aún puede mostrar el nombre local. Las calles y comercios conservan su nombre de OSM sin traducir.
- Rutas en vivo hasta ~300 km en coche (~25 km a pie); en trayectos largos solo se descargan vías principales en el corredor.
- No hay tráfico en tiempo real, restricciones de giro (`turn restrictions`) ni carriles; los tiempos no consideran pendientes (no hay datos de elevación), así que en puertos de montaña pueden quedarse algo cortos.
- Las capas Esri Canvas tienen detalle nativo hasta zoom 16; por encima, las calles se dibujan en vectorial a partir de OSM.
- Los colores de agua/parques/edificios de cada tema se aplican mediante filtros sobre teselas ráster (no hay teselas vectoriales).
- La rotación y la inclinación se hacen transformando el mapa de Leaflet con CSS 3D (Leaflet no las tiene): los textos impresos en las teselas ráster giran con el mapa y pueden verse boca abajo (las etiquetas de calle propias sí se voltean), y con el mapa inclinado se cargan más teselas.
- La guía por voz, el GPS en navegación y el Modo Rally se han probado con GPS simulado, no en un coche con un móvil real.
- Informes de recorrido: el GPS del móvil da ~1 lectura por segundo, así que la máxima y el perfil reflejan esa resolución; sin velocidad del dispositivo se calcula con el desplazamiento (se indica en el informe). Sin IndexedDB (algún modo privado) el historial solo dura la sesión.
- La detección de conducción solo funciona con el GPS activo (durante la navegación o tras «Mi ubicación»); en bici rápida (> 25 km/h sostenidos) se toma por vehículo.
- Modo Rally: las notas dependen del detalle de la geometría de OSM (en tramos con pocos nodos el ángulo es aproximado); no hay notas de cambio de rasante ni de firme (no hay datos de elevación); la voz lee las instrucciones normales, no las notas.
- La primera visita depende de descargar las teselas del mapa (~660 kB de imágenes); las siguientes salen de la caché local.

## Próximas mejoras

- Restricciones de giro y perfiles de bicicleta.
- Teselas vectoriales (MapLibre) para recolorear agua/parques de forma exacta y que los textos del mapa base no giren con él.
- Web Worker para el motor local si se calculan rutas sobre zonas mucho mayores (evaluado en la fase 6: hoy no compensa).
- Superponer mapas personalizados calibrados sobre el mapa real.
- Importación de archivos `.osm`/`.pbf` y GeoJSON arbitrarios.

## Autor

**Jorge Ferrer Gil**, desarrollador de aplicaciones multiplataforma.
[Portafolio](https://ferrerversion.github.io/FerrerVersion/) · [LinkedIn](https://www.linkedin.com/in/jorge-ferrer-gil-5008b423a/)
