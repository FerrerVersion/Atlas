# Atlas · Manual de usuario

*Guía práctica para usar Atlas en el ordenador y en el móvil.*  
*Versión de la app 0.0.0 · manual del 1 de diciembre de 2026.*

> Versión editable del manual. El PDF ([ATLAS_MANUAL_DE_USUARIO.pdf](ATLAS_MANUAL_DE_USUARIO.pdf)) se genera desde el mismo contenido con `python3 scripts/docs/build_manual_pdf.py`.

## Índice

1. [Bienvenido a Atlas](#1-bienvenido-a-atlas)
2. [Instalación](#2-instalación)
3. [Conociendo la interfaz](#3-conociendo-la-interfaz)
4. [Buscar lugares](#4-buscar-lugares)
5. [Crear una ruta](#5-crear-una-ruta)
6. [Navegación GPS](#6-navegación-gps)
7. [Favoritos](#7-favoritos)
8. [Modo Rally](#8-modo-rally)
9. [Personalización](#9-personalización)
10. [Perfil y cuenta](#10-perfil-y-cuenta)
11. [Atlas Premium](#11-atlas-premium)
12. [Uso sin Internet](#12-uso-sin-internet)
13. [Solución de problemas](#13-solución-de-problemas)
14. [Seguridad y privacidad](#14-seguridad-y-privacidad)
15. [Preguntas frecuentes](#15-preguntas-frecuentes)
16. [Soporte y versión](#16-soporte-y-versión)

---

## 1. Bienvenido a Atlas

*Qué es, para qué sirve y cómo empezar*

Atlas es una aplicación de navegación que funciona en el navegador del ordenador y del móvil, y que puedes instalar como una app. Busca lugares reales, calcula rutas en coche o a pie y te guía paso a paso con el GPS de tu dispositivo.

Todos los nombres de calles, ciudades y establecimientos proceden de **OpenStreetMap**, el mapa libre y colaborativo. Atlas nunca se inventa un lugar: si no tiene datos de una zona, te lo dice.

![Atlas en el ordenador: panel a la izquierda y mapa a la derecha.](screenshots/dashboard/01-inicio-escritorio.webp)

*Atlas en el ordenador: panel a la izquierda y mapa a la derecha.*

### Qué puedes hacer

- **Buscar** ciudades, calles, direcciones, coordenadas y lugares de interés (gasolineras, restaurantes, aparcamientos…).
- **Crear rutas** con origen, destino y paradas intermedias, en coche o a pie.
- **Navegar** con indicaciones paso a paso, voz y un mapa que gira con tu marcha.
- **Modo Rally**: un copiloto digital a pantalla completa que te anticipa las curvas, y un informe de cada recorrido.
- **Guardar favoritos** con tu propio nombre («Casa», «Trabajo»…).
- **Personalizar** el mapa con 10 estilos visuales y ajustar la app a tu gusto.
- **Usarla sin cuenta**: tu perfil y tus datos se guardan en tu dispositivo.

### Primeros pasos

1. Abre Atlas en tu navegador (capítulo 2).
2. Escribe un lugar en el buscador, por ejemplo el nombre de tu ciudad.
3. Elige el resultado y pulsa **Ir aquí** para crear una ruta hasta él.
4. Si quieres que Atlas te guíe con el GPS, pulsa **Iniciar** y concede el permiso de ubicación.

> **💡 Consejo · No necesitas cuenta**  
> Atlas funciona desde el primer momento sin registrarte. La ubicación solo se usa cuando tú la pides y nunca se envía a ningún servidor de Atlas.


---

## 2. Instalación

*Abrir Atlas e instalarlo como aplicación*

### Cómo acceder

Atlas es una web: no hace falta descargarla de ninguna tienda. Ábrela en tu navegador en **ferrerversion.github.io/Atlas**. Funciona en navegadores modernos de ordenador (Chrome, Edge, Firefox, Safari) y de móvil.

### Instalarla como aplicación (PWA)

Atlas es una aplicación web progresiva: puedes añadirla a la pantalla de inicio y abrirla en su propia ventana, como una app más. Los pasos dependen del navegador (los menús son del propio navegador, no de Atlas):

| Dispositivo | Cómo instalar |
|---|---|
| Android (Chrome) | Menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio». |
| iPhone / iPad (Safari) | Botón Compartir → «Añadir a pantalla de inicio». |
| Ordenador (Chrome, Edge) | Icono de instalar en la barra de direcciones, o menú → «Instalar Atlas · Navegación». |

> **ℹ️ Nota · Sin capturas de este paso**  
> Los diálogos de instalación pertenecen al navegador y cambian según la versión; por eso este manual no los muestra.

### Navegador o aplicación instalada

|  | En el navegador | Instalada |
|---|---|---|
| Ventana | Pestaña del navegador | Ventana propia, sin barra de direcciones |
| Funciones | Todas | Todas (las mismas) |
| Sin conexión | Abre lo ya visitado | Igual |
| Actualizaciones | Automáticas | Automáticas al abrirla |

### Permisos que puede pedir Atlas

| Permiso | Cuándo se pide | Para qué |
|---|---|---|
| Ubicación | Solo al pulsar «Mi ubicación», usarla como origen o «Iniciar» la navegación | Mostrar dónde estás y guiarte |
| Pantalla completa y orientación | Al abrir el Modo Rally en el móvil | Ver el copiloto en horizontal |
| Pantalla encendida | Durante la navegación (automático) | Que el móvil no se bloquee mientras te guía |

> **💡 Consejo · Ubicación en el móvil**  
> Los navegadores solo permiten el GPS en páginas seguras (HTTPS). La versión publicada lo es. Si denegaste el permiso, actívalo en los ajustes del navegador para este sitio.

> **ℹ️ Nota · iPhone y el Modo Rally**  
> Safari en iPhone no deja que una web gire la pantalla sola: en el Modo Rally, gira tú el teléfono a horizontal (Atlas te lo recuerda).


---

## 3. Conociendo la interfaz

*Cada elemento de la pantalla*

En el **ordenador**, el panel de Atlas está a la izquierda y los controles del mapa a la derecha. Los números de la imagen corresponden a la tabla.

![Pantalla principal en el ordenador.](screenshots/dashboard/anotadas/01-inicio-escritorio.webp)

*Pantalla principal en el ordenador.*  
**1** Buscador · **2** Pestañas · **3** Accesos rápidos · **4** Categorías de lugares · **5** Perfil · **6** Estilo del mapa · **7** Zoom · **8** Mi ubicación · **9** Cargar calles · **10** Atribución

| N.º | Elemento | Para qué sirve |
|---|---|---|
| 1 | Buscador | Busca ciudades, calles, lugares o coordenadas. |
| 2 | Pestañas | Explorar, Ruta, Estilos, Guardado y Ajustes. |
| 3 | Accesos rápidos | Saltar a Valencia, Buñol, Madrid o Barcelona. |
| 4 | Puntos de interés | Mostrar gasolineras, talleres, restaurantes… de la zona. |
| 5 | Perfil | Crear o abrir tu perfil local. |
| 6 | Estilo del mapa | Cambiar el aspecto del mapa. |
| 7 | Zoom | Acercar y alejar. |
| 8 | Mi ubicación | Centrar el mapa en tu posición (pide permiso). |
| 9 | Cargar calles | Descargar las calles reales de la zona que ves. |
| 10 | Atribución | Créditos de los datos del mapa. |

Debajo de «Mi ubicación» hay dos botones más: **Volver a la ubicación seleccionada** y **Ajustar a la ruta** (encuadra toda la ruta).

### En el móvil

El buscador y tu perfil están arriba; el panel con las pestañas aparece abajo y se desliza: arrastra el asa hacia arriba para verlo entero o hacia abajo para ver más mapa.

| Pantalla principal en el móvil. | Panel inferior desplegado (pestaña Ruta). |
|---|---|
| ![Pantalla principal en el móvil.](screenshots/dashboard/02-inicio-movil.webp) | ![Panel inferior desplegado (pestaña Ruta).](screenshots/navigation/10-ruta-movil.webp) |

### Las pestañas del panel

| Pestaña | Qué encontrarás |
|---|---|
| Explorar | Ficha del lugar elegido, accesos rápidos y puntos de interés. |
| Ruta | Origen, paradas, destino, opciones, resumen e indicaciones. |
| Estilos | Galería de los 10 estilos de mapa. |
| Guardado | Favoritos, Historial Rally y búsquedas recientes. |
| Ajustes | Perfil, apariencia, navegación, GPS, datos y «Acerca de». |

> **💡 Consejo · Con el teclado**  
> En el ordenador puedes cambiar de pestaña con las flechas, Inicio y Fin.


---

## 4. Buscar lugares

*Direcciones, calles y puntos de interés*

### Usar el buscador

1. Pulsa el buscador y escribe al menos 3 letras («Buñol», «Calle Mayor», «gasolineras»…). No importan los acentos ni las mayúsculas.
2. Aparecen los resultados mientras escribes. Cada uno indica su **tipo** (Municipio, Calle, Estación de tren…), dónde está y la distancia aproximada.
3. Pulsa un resultado (o **Enter** para elegir el primero).

![Resultados de búsqueda con tipo, zona y distancia.](screenshots/dashboard/anotadas/03-busqueda-resultados.webp)

*Resultados de búsqueda con tipo, zona y distancia.*  
**1** Texto buscado · **2** Resultado con tipo y lugar

### La ficha del lugar

Al elegir un resultado, el mapa se centra en él y la pestaña Explorar muestra su ficha con el nombre real, el tipo, la dirección y las coordenadas.

![Ficha de un lugar con sus acciones.](screenshots/dashboard/anotadas/04-ficha-lugar.webp)

*Ficha de un lugar con sus acciones.*  
**1** Nombre real (OSM) · **2** Ir aquí · **3** Guardar en favoritos

| Botón | Qué hace |
|---|---|
| Ir aquí | Crea una ruta hasta este lugar. |
| Desde aquí | Usa el lugar como punto de partida. |
| Añadir parada | Lo añade como parada de la ruta actual. |
| Cargar calles | Descarga las calles reales de la zona. |
| Estrella | Lo guarda en tus favoritos con el nombre que elijas. |

### Lugares de interés

En **Explorar → Puntos de interés** elige una categoría (Gasolineras, Talleres, Restaurantes, Aparcamientos, Hospitales y centros de salud…) para ver en el mapa los establecimientos reales de la zona. Vuelve a pulsarla para ocultarlos. También puedes escribir la categoría en el buscador, por ejemplo «restaurantes cerca».

![Restaurantes reales de la zona, marcados en el mapa.](screenshots/dashboard/05-lugares-interes.webp)

*Restaurantes reales de la zona, marcados en el mapa.*

### El menú del mapa

Haz clic (o pulsa) en cualquier punto del mapa para ver sus coordenadas y estas opciones: **Ruta desde aquí**, **Ruta hasta aquí**, **Añadir como parada**, **Guardar como favorito** y **¿Qué hay aquí?** (muestra el nombre real del sitio).

![Menú que aparece al pulsar en el mapa.](screenshots/dashboard/06-menu-mapa.webp)

*Menú que aparece al pulsar en el mapa.*

### Cómo interpretar los resultados

- Los nombres salen tal cual figuran en OpenStreetMap. Una ciudad puede aparecer primero con su nombre local (por ejemplo «València»); al elegirla, Atlas muestra el nombre en español si existe.
- Un lugar sin nombre en OpenStreetMap aparece como «(sin nombre en OSM)».
- Tus favoritos y búsquedas recientes aparecen al instante, antes que los resultados de Internet.


---

## 5. Crear una ruta

*Origen, destino, paradas y opciones*

### Paso a paso

1. Abre la pestaña **Ruta**.
2. Escribe el **origen** (A) y elige un resultado. Para salir desde donde estás, pulsa el icono de diana junto al campo («Usar mi ubicación como origen»).
3. Escribe el **destino** (B). Atlas descarga las calles necesarias y calcula la ruta: verás el tiempo que lleva calculando.
4. Elige las opciones: **Coche** o **A pie**, **Más rápida** o **Más corta**, y si quieres **Evitar autopistas y autovías**.
5. Revisa el resumen y pulsa **Iniciar** para empezar la navegación.

![Ruta con una parada intermedia.](screenshots/navigation/anotadas/07-ruta-con-parada.webp)

*Ruta con una parada intermedia.*  
**1** Origen · **2** Parada · **3** Destino · **4** Resumen · **5** Iniciar · **6** Ajustar a la ruta

### Añadir y ordenar paradas

- **Añadir parada** crea un campo nuevo (Parada 1, Parada 2…).
- Reordena con las flechas ↑ ↓ o arrastrando desde el asa de la izquierda.
- **Invertir** intercambia el origen y el destino.
- La ✕ de cada fila elimina ese punto; la estrella lo guarda en favoritos.
- En el mapa puedes arrastrar los marcadores A, 1, 2… y B para moverlos.

### Indicaciones paso a paso

Debajo del resumen están todas las maniobras: giros, rotondas («toma la 2.ª salida»), autopistas, la llegada a cada parada y al destino, con la distancia de cada una.

![Indicaciones paso a paso de la ruta.](screenshots/navigation/08-instrucciones.webp)

*Indicaciones paso a paso de la ruta.*

### Ejemplo completo

En Buñol (Valencia), con los datos de demostración incluidos (**Ajustes → Cargar demo offline**):

1. Origen: escribe «Blasco» y elige **Avenida de Vicente Blasco Ibáñez**.
2. Destino: escribe «Doctor Beltr» y elige **Avenida del Doctor Beltrán Báguena**.
3. **Añadir parada** → escribe «Severo Ochoa» y elige **Calle de Severo Ochoa**.
4. Atlas muestra la ruta en dos tramos (unos 1,2 km y 2 min en coche) con sus indicaciones.
5. Pulsa **Iniciar** para navegar, o **▶** dentro de la navegación para ver una simulación.

### Modificar o cancelar

- Cambia cualquier campo o paradas y la ruta se recalcula sola.
- **Limpiar ruta** (al final del resumen) borra la ruta.
- Durante la navegación, **Salir de la navegación** (✕) la termina sin borrar la ruta.

> **ℹ️ Nota · Por qué a veces tarda**  
> Atlas calcula la ruta en tu dispositivo con datos que descarga en ese momento de servidores públicos de OpenStreetMap. Si están saturados, una ruta larga puede tardar decenas de segundos; a partir de 20 s, Atlas te lo indica.

> **⚠️ Importante · Ruta aproximada**  
> Si alguna descarga falla, Atlas calcula con lo que llegó y marca la ruta como **aproximada**. Si no hay datos de carreteras, no inventa una ruta: te explica el motivo.


---

## 6. Navegación GPS

*Que Atlas te guíe*

### Activar la ubicación

Pulsa **Mi ubicación** para ver dónde estás (punto azul) o **Iniciar** en una ruta. La primera vez, el navegador te pedirá permiso: concédelo para este sitio.

![Tu posición en el mapa tras pulsar «Mi ubicación».](screenshots/navigation/anotadas/06b-mi-ubicacion.webp)

*Tu posición en el mapa tras pulsar «Mi ubicación».*  
**1** Tu posición · **2** Mi ubicación

### La pantalla de navegación

![Navegación en el ordenador.](screenshots/navigation/anotadas/09-navegacion-escritorio.webp)

*Navegación en el ordenador.*  
**1** Próxima maniobra · **2** Modo Rally · **3** Simular recorrido · **4** Salir

| Elemento | Qué indica o hace |
|---|---|
| Tarjeta superior | Próxima maniobra, distancia hasta ella y calle. |
| Barra inferior | Velocidad, lo que queda (distancia, tiempo, hora de llegada), lo recorrido y el tiempo de viaje. |
| ‹  › | Ver la maniobra anterior o la siguiente. |
| ▶ | Simular el recorrido (×8), para ver la ruta antes de salir. |
| Diana | Seguir mi ubicación GPS. |
| Altavoz | Silenciar o activar la voz. |
| Bandera | Abrir el Modo Rally (capítulo 8). |
| ✕ | Salir de la navegación. |

| Navegación en el móvil. | En horizontal: columna lateral compacta. |
|---|---|
| ![Navegación en el móvil.](screenshots/navigation/11-navegacion-movil.webp) | ![En horizontal: columna lateral compacta.](screenshots/navigation/12-navegacion-horizontal.webp) |

### Orientación del mapa

- **Rumbo arriba**: el mapa gira con tu marcha y se inclina en perspectiva.
- **Norte arriba**: mapa plano con el norte hacia arriba.
- **Vista libre**: si mueves el mapa, puedes girarlo e inclinarlo; vuelve con **Recentrar** o, si está activado, a los 15 s sin tocarlo.
- La vista por defecto y el zoom se eligen en **Ajustes → Navegación**.

### Si te desvías

Atlas detecta que te has salido de la ruta (también si vas en sentido contrario) y la **recalcula desde tu posición y en tu sentido de marcha**, conservando las paradas pendientes. Tolera las imprecisiones del GPS para no recalcular sin motivo.

### Velocidad y señal

- La velocidad sale del GPS. Si la señal es débil o antigua, verás «—» en lugar de un número.
- En túneles, Atlas estima tu avance hasta 30 segundos.
- Atlas no muestra límites de velocidad: no dispone de datos fiables. Respeta siempre la señalización.

### Simulación y conducción

La simulación (▶) sirve para repasar la ruta. Si Atlas detecta que vas en coche, el botón ▶ se bloquea con un candado para que no sustituya tu posición real por accidente. Puedes cambiarlo en **Ajustes → GPS y movimiento**.

> **⚠️ Importante · Seguridad al volante**  
> Configura la ruta y la app **antes de iniciar la marcha**. No manipules el teléfono mientras conduces: si necesitas cambiar algo, detente en un lugar seguro. Atlas no sustituye a la señalización vial ni a tu criterio como conductor.


---

## 7. Favoritos

*Tus lugares con nombre propio*

### Guardar un lugar

Puedes guardar un favorito desde varios sitios. En todos te pedirá un **nombre propio** (obligatorio, hasta 40 caracteres): «Casa», «Trabajo», «Gimnasio»…

- La **estrella** de la ficha de un lugar.
- **Guardar como favorito** en el menú del mapa.
- La estrella de una parada en la pestaña Ruta.
- **Guardar mi ubicación** en Guardado → Favoritos.

![Guardar un punto del mapa como favorito.](screenshots/dashboard/20-guardar-favorito.webp)

*Guardar un punto del mapa como favorito.*

### Consultarlos

En la pestaña **Guardado** está la lista, con buscador y orden. En el mapa aparecen como estrellas (con su nombre al acercarte); el botón del ojo los muestra u oculta.

| Favoritos en el mapa. | Lista de favoritos en Guardado. |
|---|---|
| ![Favoritos en el mapa.](screenshots/dashboard/18-favoritos-mapa.webp) | ![Lista de favoritos en Guardado.](screenshots/dashboard/19-favoritos-lista.webp) |

### Acciones de cada favorito

| Acción | Qué hace |
|---|---|
| Ir a | Crea una ruta hasta él. |
| Centrar el mapa | Lo muestra en el mapa. |
| Editar | Cambia el nombre. |
| Cambiar la ubicación | Aparece una mira en el centro del mapa: mueve el mapa hasta el sitio correcto y guarda. |
| Eliminar | Lo borra (con confirmación). |

> **💡 Consejo · Atajo**  
> Al escribir en el origen, el destino o una parada, tus favoritos aparecen entre los primeros resultados.


---

## 8. Modo Rally

*Tu copiloto digital*

El Modo Rally muestra la misma ruta y la misma navegación como un **copiloto de rally**: te anticipa la próxima curva con su dirección, su ángulo y la distancia. Está pensado para el móvil en **horizontal** y en un soporte.

### Cómo acceder

1. Crea una ruta y pulsa **Iniciar**.
2. Pulsa el botón de la **bandera** (Modo Rally).
3. En el móvil, Atlas pide pantalla completa y horizontal. En iPhone, gira tú el teléfono.
4. Para volver a la navegación normal, pulsa **Salir del modo rally** (✕): todo sigue igual.

![Modo Rally en un móvil en horizontal (simulación).](screenshots/rally/anotadas/13-rally-horizontal.webp)

*Modo Rally en un móvil en horizontal (simulación).*  
**1** Velocidad · **2** Curva actual · **3** Distancia · **4** Siguiente

| N.º | Zona | Qué indica |
|---|---|---|
| 1 | Velocidad | Tu velocidad en km/h según el GPS («—» si la señal no es fiable). |
| 2 | Curva actual | Flecha con la forma de la curva, dirección y ángulo («IZQUIERDA 45°») y su clase («Curva suave»). |
| 3 | Distancia | Metros hasta la curva, con barra de anticipación. Al acercarte pasa a «PREPARA» y después a «AHORA». |
| 4 | Después | La siguiente curva, la secuencia de notas («IZQ 45 · IZQ 35 · 450 · LLEGADA») y los datos de la ruta. |

### Cómo leer las curvas

Atlas mide la geometría real de la carretera. El ángulo es el giro total de la curva; la clase resume lo cerrada que es:

![Clases de curva según su ángulo (y su radio, cuando se puede medir: se toma la más suave de las dos).](diagrams/manual-curvas.svg)

*Clases de curva según su ángulo (y su radio, cuando se puede medir: se toma la más suave de las dos).*

- Los ángulos se redondean de 5 en 5 hasta 45° y de 15 en 15 a partir de ahí. Un «≈» indica que el ángulo es aproximado.
- Dos curvas muy seguidas se leen juntas: «DER 60 Y IZQ 90».
- Los giros en cruces, rotondas, incorporaciones, salidas, paradas y la llegada aparecen como notas propias.
- Si te sales de la ruta verás «FUERA DE RUTA · Recalculando» y ninguna nota antigua.

### Botones de la barra superior

Pausar la grabación (REC), mostrar el mapa, **pantalla limpia** (solo curva, velocidad y distancia), **color** (Rojo, Amarillo, Azul o Mono), **modo nocturno** (negro puro), voz, salir del Modo Rally y salir de la navegación.

![El mismo tramo con el color Amarillo.](screenshots/rally/14-rally-variante.webp)

*El mismo tramo con el color Amarillo.*

### Grabación y fin del recorrido

- Al entrar en el Modo Rally con el GPS real, Atlas **graba** tu recorrido (indicador REC). La simulación nunca se graba («SIM · NO SE REGISTRA»).
- Pulsa **Finalizar recorrido** para ver el informe.
- Si sales de la navegación sin finalizar, el recorrido queda pendiente: no se pierde. Si la app se cierra, se recupera al volver a abrirla.

### El informe y sus estadísticas

![Informe de un recorrido (datos de ejemplo calculados por Atlas).](screenshots/rally/17-informe-completo.webp)

*Informe de un recorrido (datos de ejemplo calculados por Atlas).*

| Dato | Significado |
|---|---|
| Mapa | Tu trazado real coloreado por velocidad y la ruta planificada en discontinuo. |
| Perfil de velocidades | Porcentaje del tiempo en movimiento en cada intervalo (0–60, 60–100, 100–200, 200–250 y 250 km/h o más). Suma 100 %. |
| Velocidad media | Distancia entre la duración total. |
| Media en movimiento | Sin contar el tiempo parado. |
| Velocidad máxima | La mayor velocidad mantenida en lecturas fiables (un pico aislado no cuenta). |
| Calidad de los datos | Avisos sobre lecturas descartadas o huecos del GPS. |

> **ℹ️ Nota · Datos insuficientes**  
> Si hay muy pocas lecturas válidas (menos de 1 minuto en movimiento, por ejemplo), Atlas no muestra velocidades y solo da un aviso: prefiere no mostrar cifras poco fiables.

### Guardar y consultar recorridos

1. En el informe, pulsa **Guardar recorrido** y ponle un nombre.
2. Encuéntralo en **Guardado → Historial Rally**: búscalo, ábrelo, renómbralo o elimínalo.

![Historial Rally en la pestaña Guardado.](screenshots/rally/15-historial-rally.webp)

*Historial Rally en la pestaña Guardado.*

> **★ Disponibilidad · Exportar GPX**  
> En un recorrido guardado puede aparecer **Exportar GPX**, para llevar tu trazado a otras apps. Es una función de **Atlas Premium** (capítulo 11) y todavía no está disponible en la versión publicada.

> **⚠️ Importante · Respeta las normas**  
> El Modo Rally es una ayuda de lectura de la carretera, no una invitación a correr. Los informes son descriptivos: no hay récords ni comparaciones. Cumple siempre los límites de velocidad y las normas de tráfico.


---

## 9. Personalización

*Estilos, temas y ajustes*

### Estilos de mapa

En la pestaña **Estilos** (o con el botón de capas del mapa) eliges entre 10 estilos, agrupados en Clásicos, Realistas, Oscuros, Futuristas y Creativos. Cambiar de estilo no altera tu búsqueda, tu ruta ni tus paradas. El color de los botones de Atlas se adapta al estilo elegido.

![Galería de estilos.](screenshots/settings/21-galeria-estilos.webp)

*Galería de estilos.*

| Oscuro Premium | Cyberpunk | Blueprint |
|---|---|---|
| ![Oscuro Premium](screenshots/settings/tema-dark-premium.webp) | ![Cyberpunk](screenshots/settings/tema-cyberpunk.webp) | ![Blueprint](screenshots/settings/tema-blueprint.webp) |

| Satélite | Fantasía | Retro Arcade |
|---|---|---|
| ![Satélite](screenshots/settings/tema-satellite.webp) | ![Fantasía](screenshots/settings/tema-fantasy.webp) | ![Retro Arcade](screenshots/settings/tema-retro-arcade.webp) |

| Topográfico | Dibujo a mano | Minimalista |
|---|---|---|
| ![Topográfico](screenshots/settings/tema-topographic.webp) | ![Dibujo a mano](screenshots/settings/tema-hand-drawn.webp) | ![Minimalista](screenshots/settings/tema-minimal.webp) |

### Ajustes

La pestaña **Ajustes** reúne todas las opciones. Se aplican al momento y se guardan en tu dispositivo.

| Apariencia | Navegación |
|---|---|
| ![Apariencia](screenshots/settings/24a-ajustes-apariencia.webp) | ![Navegación](screenshots/settings/24b-ajustes-navegacion.webp) |

| Categoría | Opciones |
|---|---|
| Apariencia | Tema de la interfaz (Claro, Oscuro, Automático), estilo del mapa, mapa nocturno automático (de 20:00 a 7:00), mostrar etiquetas, color y modo nocturno del Modo Rally. |
| Navegación | Vista al navegar (Rumbo arriba o Norte arriba), zoom (Lejos a Muy cerca), volver a seguir automáticamente, indicaciones adicionales, guía por voz, medio de transporte y tipo de ruta por defecto, evitar autopistas, pantalla limpia y mapa en el Modo Rally. |
| GPS y movimiento | Alta precisión al navegar (más batería) y bloquear ▶ mientras conduces. |
| Datos y almacenamiento | Espacio usado; eliminar recorridos o favoritos y restablecer ajustes (con confirmación); cargar calles automáticamente; cargar la demo offline; vaciar caché; editor de mapas personalizados. |
| Acerca de Atlas | Versión, compilación, fuentes y licencias de los datos. |

| GPS y movimiento | Datos y almacenamiento |
|---|---|
| ![GPS y movimiento](screenshots/settings/24c-ajustes-gps-y-movimiento.webp) | ![Datos y almacenamiento](screenshots/settings/24d-ajustes-datos-y-almacenamiento.webp) |

### Mapas personalizados

En **Ajustes → Editor de mapas personalizados** puedes cargar una imagen (PNG, JPG o WebP), calibrarla con puntos de referencia, dibujar nodos y vías con tus propios nombres, calcular rutas en ella y exportarla o importarla como archivo JSON. La imagen nunca sale de tu dispositivo.

![Editor de mapas personalizados.](screenshots/settings/25-editor-mapas.webp)

*Editor de mapas personalizados.*


---

## 10. Perfil y cuenta

*Tu perfil local y la cuenta opcional*

### Perfil local (sin cuenta)

1. Pulsa el **avatar** de la esquina superior (o la tarjeta del perfil en Ajustes).
2. Escribe un nombre o apodo (de 1 a 30 caracteres; no tiene que ser real) y pulsa **Crear perfil**.
3. Para añadir una foto, pulsa **Elegir foto**, encuádrala con el zoom y arrastrando, y pulsa **Usar foto**. Se reduce y se guarda en tu dispositivo.
4. Con **Editar perfil** cambias el nombre; también puedes cambiar o quitar la foto.

| Crear el perfil. | Perfil con estadísticas locales. |
|---|---|
| ![Crear el perfil.](screenshots/profile/22-crear-perfil.webp) | ![Perfil con estadísticas locales.](screenshots/profile/23-perfil.webp) |

El perfil muestra datos de este dispositivo: favoritos, recorridos guardados y kilómetros. **Se guarda únicamente en tu dispositivo**: no hay correo, contraseña ni servidor.

> **★ Disponibilidad · Cuenta y nube: aún no disponible**  
> Lo que sigue describe la **cuenta opcional (Atlas Cloud)**, que ya está programada y probada pero **todavía no está activa en la versión publicada**. Si en tu Atlas no aparece «Cuenta y nube» en Ajustes, es por eso: todo lo demás funciona igual.

### Crear una cuenta

1. Ajustes → **Cuenta y nube** → **Crear cuenta**.
2. Escribe tu correo y una contraseña (mínimo 10 caracteres, con letras y números).
3. Marca la casilla de consentimiento y pulsa **Crear cuenta**.
4. Abre el enlace del correo que recibirás para confirmar la cuenta.

| Iniciar sesión. | Crear cuenta (con consentimiento). |
|---|---|
| ![Iniciar sesión.](screenshots/profile/26-cuenta-entrar.webp) | ![Crear cuenta (con consentimiento).](screenshots/profile/27-cuenta-crear.webp) |

### Iniciar y cerrar sesión

- **Entrar** con tu correo y contraseña. La sesión se mantiene al volver a abrir Atlas.
- Tras 5 contraseñas incorrectas seguidas, la cuenta se bloquea unos minutos por seguridad.
- **Cerrar sesión** no borra nada de tu dispositivo.

### Recuperar el acceso

1. En la pantalla de entrar, pulsa **¿Has olvidado la contraseña?**
2. Escribe tu correo y pulsa **Enviar enlace**.
3. Abre el enlace del correo: Atlas te pedirá una contraseña nueva.

### Seguridad de la cuenta

![Opciones de seguridad de la cuenta.](screenshots/profile/31-seguridad-cuenta.webp)

*Opciones de seguridad de la cuenta.*

- **Activar verificación en dos pasos**: escanea el código QR con una app de autenticación y escribe el código de 6 cifras. Desde entonces, al entrar se te pedirá ese código.
- **Cerrar sesión en todos los dispositivos**: útil si perdiste un móvil.
- **Cerrar sesión y borrar los datos de este dispositivo**: para ordenadores o móviles compartidos. Borra de este dispositivo tus favoritos, recorridos, perfil, foto e historial; lo que hay en la nube no se toca.

### Perfil en la nube y sincronización

**Subir mi perfil** guarda tu nombre y tu foto en la nube (gratis). La **sincronización** de favoritos, recorridos y ajustes entre dispositivos es parte de Atlas Premium: antes de activarla verás qué hay en tu dispositivo y elegirás qué subir. Nada se borra de tu dispositivo.

| Vista previa antes de subir. | Sincronización al día (con Premium activo). |
|---|---|
| ![Vista previa antes de subir.](screenshots/profile/29-sincronizacion-vista-previa.webp) | ![Sincronización al día (con Premium activo).](screenshots/profile/30-cuenta-premium-sincronizada.webp) |

### Eliminar la cuenta

Pulsa **Eliminar cuenta**, escribe tu contraseña (y el código si usas la verificación en dos pasos) y escribe **ELIMINAR**. Se borran para siempre la cuenta y todo lo guardado en la nube, y se cancela Premium si lo tienes. Los datos de tu dispositivo **no** se tocan.


---

## 11. Atlas Premium

*Funciones adicionales con suscripción*

> **★ Disponibilidad · Pendiente de publicar**  
> **Atlas Premium todavía no está a la venta.** Los pagos están programados y probados en un entorno de pruebas, pero no hay cobros reales ni la opción aparece en la versión publicada. Este capítulo describe cómo funcionará según lo ya construido.

### Gratis frente a Premium

|  | Gratis | Premium |
|---|---|---|
| Mapas, búsqueda, rutas, navegación, Modo Rally, informes, favoritos, perfil, estilos, offline | Sí | Sí |
| Perfil en la nube (nombre y foto) | Sí (con cuenta) | Sí |
| Copia y sincronización en la nube | — | Sí |
| Exportar recorridos en GPX | — | Sí |
| Historial en la nube sin límite | — | Sí |
| Rally Pro, análisis avanzado, mapas avanzados, planificación avanzada | — | Próximamente |

Nada de lo que ya usas en Atlas pasa a ser de pago.

![Pantalla de Atlas Premium (entorno de pruebas).](screenshots/profile/32-premium-oferta.webp)

*Pantalla de Atlas Premium (entorno de pruebas).*

### Cómo suscribirse (cuando esté disponible)

1. Inicia sesión y confirma tu correo.
2. En Ajustes → Cuenta y nube → **Atlas Premium**, elige el plan: **3,99 € al mes** o **29,99 € al año**.
3. Pulsa **Suscribirme**: se abrirá la página de pago segura de Stripe. Atlas no ve los datos de tu tarjeta.
4. Al volver, Atlas comprueba el pago con el servidor y activa Premium en unos segundos.

### Gestionar y cancelar

- **Gestionar suscripción** abre el portal de Stripe: cambia de plan o de tarjeta, consulta facturas o **cancela**.
- Si cancelas, Premium sigue activo hasta el final del periodo pagado.
- Si Premium termina, la sincronización se pausa, pero tus datos de la nube se conservan y puedes verlos, exportarlos o borrarlos.
- **Restaurar acceso** vuelve a comprobar tu suscripción si pagaste y Premium no se activó.

> **ℹ️ Nota · Precios**  
> Los precios indicados son los configurados en la app. El importe final lo muestra la página de pago de Stripe antes de confirmar.


---

## 12. Uso sin Internet

*Qué funciona sin conexión*

Atlas guarda en tu dispositivo la aplicación, el mapa que ya has visto y tus datos. Sin conexión puedes seguir usando buena parte de la app.

![Qué funciona con y sin conexión.](diagrams/manual-offline.svg)

*Qué funciona con y sin conexión.*

### Qué se queda guardado en tu dispositivo

- La aplicación (tras la primera visita).
- Las teselas del mapa que ya viste (hasta 14 días).
- Las calles y lugares descargados (hasta 7 días).
- Tus favoritos, búsquedas recientes, perfil, foto y ajustes.
- Tus recorridos del Historial Rally.

### Al recuperar la conexión

Lo que falte se descarga cuando lo necesites (al mover el mapa o calcular una ruta). Si usas la cuenta con sincronización (próximamente), los cambios pendientes se suben solos.

> **💡 Consejo · Pruébalo sin conexión**  
> En **Ajustes → Cargar demo offline (Buñol)** se cargan calles y lugares reales de Buñol incluidos en la app: puedes buscar y calcular rutas allí sin Internet (las teselas del fondo sí necesitan conexión la primera vez).

> **⚠️ Importante · Limitaciones**  
> La primera visita necesita conexión. Sin Internet no puedes buscar lugares nuevos ni calcular rutas por zonas cuyas calles no se hayan descargado. En algunos modos privados del navegador, lo guardado solo dura la sesión.


---

## 13. Solución de problemas

*Qué hacer cuando algo no va*

#### El GPS no funciona

**Posible causa:** Permiso de ubicación denegado, ubicación desactivada en el dispositivo o señal débil (interiores, túneles).

**Solución:**

1. Comprueba que la ubicación del dispositivo está activada.
2. En los ajustes del navegador, permite la ubicación para el sitio de Atlas y recarga la página.
3. Sal al exterior o espera unos segundos a que mejore la señal; «—» en la velocidad indica señal poco fiable.

**Cuándo pedir ayuda:** Si con el permiso concedido nunca aparece tu posición.

#### Atlas no encuentra una dirección

**Posible causa:** Texto demasiado corto, el lugar no tiene ese nombre en OpenStreetMap o no hay conexión.

**Solución:**

1. Escribe al menos 3 letras y prueba sin el número de portal.
2. Prueba con el nombre del municipio o una calle cercana, o pulsa en el mapa y usa «¿Qué hay aquí?».
3. Comprueba la conexión a Internet.

**Cuándo pedir ayuda:** Si un lugar conocido no aparece nunca (puede faltar en OpenStreetMap).

#### No aparece una ruta

**Posible causa:** Los servidores públicos de mapas están saturados, el destino no tiene acceso por carretera, o la ruta es demasiado larga.

**Solución:**

1. Espera: con los servidores lentos, Atlas te indica el tiempo que lleva calculando.
2. Comprueba el medio (Coche o A pie) y desactiva «Evitar autopistas» si no hay alternativa.
3. Divide un viaje muy largo (más de ~300 km) con paradas intermedias.

**Cuándo pedir ayuda:** Si nunca aparece la ruta entre dos puntos cercanos y accesibles.

#### La navegación se detiene o no avanza

**Posible causa:** Señal GPS perdida, el navegador ha pausado la página o has salido de la ruta.

**Solución:**

1. Mantén Atlas en primer plano mientras navegas.
2. Comprueba que «Seguir mi ubicación GPS» está activo.
3. Si estás fuera de la ruta, espera unos segundos al recálculo.

**Cuándo pedir ayuda:** Si se detiene con buena señal y la app en primer plano.

#### El mapa no carga (cuadros grises)

**Posible causa:** Sin conexión, servidor de teselas lento o estilo que depende de un proveedor no disponible.

**Solución:**

1. Comprueba la conexión.
2. Cambia a otro estilo de mapa (por ejemplo Clásico).
3. Recarga la página.

**Cuándo pedir ayuda:** Si ningún estilo carga con buena conexión.

#### La aplicación va lenta

**Posible causa:** Muchas calles cargadas en memoria, estilos con efectos o un dispositivo antiguo.

**Solución:**

1. Usa un estilo sencillo (Clásico o Minimalista).
2. En Ajustes → Datos, vacía la caché.
3. Cierra otras pestañas o apps.

**Cuándo pedir ayuda:** Si va lenta incluso con el estilo Clásico.

#### No se sincronizan los datos (próximamente)

**Posible causa:** Sin conexión, sin Premium activo, sincronización desactivada o una navegación en curso (Atlas espera a que termine).

**Solución:**

1. Comprueba el estado en Cuenta y nube → Sincronización.
2. Pulsa «Sincronizar ahora».
3. Si dice «Sin Premium activo», pulsa «Restaurar acceso».

**Cuándo pedir ayuda:** Si el estado muestra un error que no desaparece.

#### No puedo acceder a mi cuenta (próximamente)

**Posible causa:** Contraseña olvidada, correo sin confirmar o bloqueo temporal tras varios intentos.

**Solución:**

1. Usa «¿Has olvidado la contraseña?».
2. Busca el correo de confirmación (también en spam).
3. Si viste «Demasiados intentos», espera unos minutos.

**Cuándo pedir ayuda:** Si no recibes ningún correo de Atlas.

#### Problemas con Premium (próximamente)

**Posible causa:** El pago aún se está confirmando o no llegó la confirmación de Stripe.

**Solución:**

1. Espera un minuto: Atlas comprueba el pago automáticamente.
2. Pulsa «Restaurar acceso».
3. En «Gestionar suscripción», comprueba el estado en Stripe.

**Cuándo pedir ayuda:** Si pagaste y tras restaurar sigue sin activarse.

> **ℹ️ Nota · Contactar con soporte**  
> Atlas aún no tiene un canal de soporte oficial (correo o formulario). Consulta el capítulo 16.


---

## 14. Seguridad y privacidad

*Tus datos y un uso responsable*

> **⚠️ Importante · Antes de conducir**  
> Configura la ruta y maneja la aplicación **antes de iniciar la marcha**. **No manipules el teléfono mientras conduces.** Usa un soporte homologado. Atlas no sustituye a la señalización vial ni al criterio del conductor: ante cualquier contradicción, manda la señalización.

### Permisos de ubicación

Atlas solo usa el GPS cuando tú lo pides y nunca en segundo plano. Tu ubicación se procesa en tu dispositivo y **no se envía a ningún servidor de Atlas**. Puedes retirar el permiso en cualquier momento desde los ajustes del navegador.

### Qué datos se guardan y dónde

| Dato | Dónde |
|---|---|
| Favoritos, búsquedas recientes, perfil y ajustes | En tu dispositivo (almacenamiento del navegador). |
| Foto de perfil y recorridos | En tu dispositivo (base de datos del navegador). |
| Mapa y calles vistos | Caché del navegador (caduca sola). |
| Con cuenta y sincronización (próximamente) | Además, una copia en la nube solo de lo que elijas; puedes descargarla o borrarla. |

Para mostrar el mapa y buscar, tu navegador pide datos a servicios de mapas (OpenStreetMap, Esri, OpenTopoMap): como en cualquier web de mapas, esos servicios reciben la zona consultada. Atlas no envía estadísticas de uso.

### Protección de la cuenta (próximamente)

- Usa una contraseña larga y única para Atlas.
- Activa la **verificación en dos pasos**.
- Si pierdes un dispositivo, usa **Cerrar sesión en todos los dispositivos**.
- En dispositivos compartidos, usa **Cerrar sesión y borrar los datos de este dispositivo**.

### Buenas prácticas

- Protege tu dispositivo con bloqueo de pantalla: los datos locales no van cifrados por Atlas.
- Ten en cuenta que tus favoritos pueden revelar tu domicilio: ponles nombres discretos si compartes el dispositivo.
- Mantén el navegador actualizado.


---

## 15. Preguntas frecuentes

**¿Atlas es gratis?**  
Sí. Todo lo que hay en la versión publicada es gratuito y no necesita cuenta. Atlas Premium (todavía no disponible) añadirá funciones extra sin recortar las actuales.

**¿Necesito crear una cuenta?**  
No. La cuenta será opcional y solo servirá para la copia en la nube y Premium.

**¿Atlas envía mi ubicación a algún sitio?**  
No. La ubicación se usa en tu dispositivo y solo cuando tú la pides.

**¿De dónde salen los mapas y los nombres?**  
De OpenStreetMap (datos y nombres) y de los servicios de teselas de OpenStreetMap, Esri y OpenTopoMap. Puedes ver todas las fuentes en Ajustes → Acerca de Atlas.

**¿Tiene tráfico en tiempo real o límites de velocidad?**  
No. Atlas no dispone de esos datos. Tampoco tiene en cuenta restricciones de giro ni carriles.

**¿Hasta qué distancia calcula rutas?**  
Hasta unos 300 km en coche y unos 25 km a pie. Para viajes más largos, añade paradas intermedias.

**¿Por qué una ruta tarda en aparecer?**  
Atlas descarga en el momento las calles de servidores públicos de OpenStreetMap; si están saturados, tarda más.

**¿La voz lee las notas del Modo Rally?**  
No: la voz lee las indicaciones normales de navegación.

**¿Se graban mis recorridos siempre?**  
Solo en el Modo Rally con el GPS real, y solo se guardan en el Historial si tú pulsas «Guardar recorrido». La simulación nunca se graba.

**¿Puedo usar Atlas sin conexión?**  
En parte: la app, el mapa ya visto, tus datos y las rutas por calles ya descargadas. Ver el capítulo 12.

**¿Cómo borro mis datos?**  
En Ajustes → Datos y almacenamiento puedes eliminar recorridos y favoritos o restablecer los ajustes. También puedes borrar los datos del sitio desde el navegador.

**¿Funciona igual en iPhone?**  
Sí, con una diferencia: en el Modo Rally tendrás que girar tú el teléfono a horizontal.


---

## 16. Soporte y versión

*Información de la versión y cómo informar de errores*

### Versión

Puedes ver la versión exacta en **Ajustes → Acerca de Atlas**: número de versión, identificador de compilación y fecha. Este manual corresponde a la versión **0.0.0** (compilación 177e067, 1 de diciembre de 2026) más las funciones de cuenta y Premium indicadas como «próximamente».

![Ajustes → Acerca de Atlas.](screenshots/settings/24e-ajustes-acerca-de-atlas.webp)

*Ajustes → Acerca de Atlas.*

### Informar de un error

Cuando informes de un problema, indica:

- La versión y la compilación (Ajustes → Acerca de Atlas).
- El dispositivo, el sistema y el navegador.
- Qué hacías, qué esperabas y qué pasó (si puedes, una captura de pantalla).
- Si el error es de una ruta: el origen y el destino.

### Ayuda y soporte

Atlas es un proyecto desarrollado por **Jorge Ferrer Gil**. Por ahora **no existe un canal de soporte oficial** (correo, teléfono o formulario). La única vía de contacto publicada por el proyecto es la del autor en su portafolio: **ferrerversion.github.io/FerrerVersion**.

> **ℹ️ Nota · Licencias**  
> Datos © colaboradores de OpenStreetMap (ODbL 1.0). Teselas: OpenStreetMap, Esri y OpenTopoMap (CC-BY-SA). Búsqueda: Photon (komoot) y Nominatim (OSMF). Tipografías con licencia SIL Open Font License.

