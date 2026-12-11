# -*- coding: utf-8 -*-
"""
Contenido del Manual de usuario de Atlas: UNA sola fuente para el PDF y el Markdown
(build_manual_pdf.py genera los dos), así nunca dicen cosas distintas.

Bloques: ('p', texto) · ('h', subtítulo) · ('steps', [pasos]) · ('bullets', [puntos])
('tip'|'warn'|'note'|'avail', título, texto) · ('img', ruta, pie, {'annotate':bool,'width':0..1})
('imgrow', [(ruta, pie), ...]) · ('table', cabecera, filas, anchos) · ('diagram', nombre, pie)
('qa', pregunta, respuesta) · ('problem', título, causa, [pasos], cuándo_soporte)
Marcado en línea: **negrita**.
"""

S = 'docs/atlas-documentation/screenshots/'

MANUAL = {
    'title': 'Manual de usuario',
    'subtitle': 'Guía práctica para usar Atlas en el ordenador y en el móvil',
    'version': 'Versión de la app 0.0.0 · manual del 1 de diciembre de 2026',
}

CHAPTERS = [
    # ------------------------------------------------------------------ 1
    ('Bienvenido a Atlas', 'Qué es, para qué sirve y cómo empezar', [
        ('p', 'Atlas es una aplicación de navegación que funciona en el navegador del ordenador y del móvil, y que puedes instalar como una app. Busca lugares reales, calcula rutas en coche o a pie y te guía paso a paso con el GPS de tu dispositivo.'),
        ('p', 'Todos los nombres de calles, ciudades y establecimientos proceden de **OpenStreetMap**, el mapa libre y colaborativo. Atlas nunca se inventa un lugar: si no tiene datos de una zona, te lo dice.'),
        ('img', S + 'dashboard/01-inicio-escritorio.webp', 'Atlas en el ordenador: panel a la izquierda y mapa a la derecha.', {'width': 1.0}),
        ('h', 'Qué puedes hacer'),
        ('bullets', [
            '**Buscar** ciudades, calles, direcciones, coordenadas y lugares de interés (gasolineras, restaurantes, aparcamientos…).',
            '**Crear rutas** con origen, destino y paradas intermedias, en coche o a pie.',
            '**Navegar** con indicaciones paso a paso, voz y un mapa que gira con tu marcha.',
            '**Modo Rally**: un copiloto digital a pantalla completa que te anticipa las curvas, y un informe de cada recorrido.',
            '**Guardar favoritos** con tu propio nombre («Casa», «Trabajo»…).',
            '**Personalizar** el mapa con 10 estilos visuales y ajustar la app a tu gusto.',
            '**Usarla sin cuenta**: tu perfil y tus datos se guardan en tu dispositivo.',
        ]),
        ('h', 'Primeros pasos'),
        ('steps', [
            'Abre Atlas en tu navegador (capítulo 2).',
            'Escribe un lugar en el buscador, por ejemplo el nombre de tu ciudad.',
            'Elige el resultado y pulsa **Ir aquí** para crear una ruta hasta él.',
            'Si quieres que Atlas te guíe con el GPS, pulsa **Iniciar** y concede el permiso de ubicación.',
        ]),
        ('tip', 'No necesitas cuenta', 'Atlas funciona desde el primer momento sin registrarte. La ubicación solo se usa cuando tú la pides y nunca se envía a ningún servidor de Atlas.'),
    ]),
    # ------------------------------------------------------------------ 2
    ('Instalación', 'Abrir Atlas e instalarlo como aplicación', [
        ('h', 'Cómo acceder'),
        ('p', 'Atlas es una web: no hace falta descargarla de ninguna tienda. Ábrela en tu navegador en **ferrerversion.github.io/Atlas**. Funciona en navegadores modernos de ordenador (Chrome, Edge, Firefox, Safari) y de móvil.'),
        ('h', 'Instalarla como aplicación (PWA)'),
        ('p', 'Atlas es una aplicación web progresiva: puedes añadirla a la pantalla de inicio y abrirla en su propia ventana, como una app más. Los pasos dependen del navegador (los menús son del propio navegador, no de Atlas):'),
        ('table', ['Dispositivo', 'Cómo instalar'], [
            ['Android (Chrome)', 'Menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».'],
            ['iPhone / iPad (Safari)', 'Botón Compartir → «Añadir a pantalla de inicio».'],
            ['Ordenador (Chrome, Edge)', 'Icono de instalar en la barra de direcciones, o menú → «Instalar Atlas · Navegación».'],
        ], [0.32, 0.68]),
        ('note', 'Sin capturas de este paso', 'Los diálogos de instalación pertenecen al navegador y cambian según la versión; por eso este manual no los muestra.'),
        ('h', 'Navegador o aplicación instalada'),
        ('table', ['', 'En el navegador', 'Instalada'], [
            ['Ventana', 'Pestaña del navegador', 'Ventana propia, sin barra de direcciones'],
            ['Funciones', 'Todas', 'Todas (las mismas)'],
            ['Sin conexión', 'Abre lo ya visitado', 'Igual'],
            ['Actualizaciones', 'Automáticas', 'Automáticas al abrirla'],
        ], [0.24, 0.38, 0.38]),
        ('h', 'Permisos que puede pedir Atlas'),
        ('table', ['Permiso', 'Cuándo se pide', 'Para qué'], [
            ['Ubicación', 'Solo al pulsar «Mi ubicación», usarla como origen o «Iniciar» la navegación', 'Mostrar dónde estás y guiarte'],
            ['Pantalla completa y orientación', 'Al abrir el Modo Rally en el móvil', 'Ver el copiloto en horizontal'],
            ['Pantalla encendida', 'Durante la navegación (automático)', 'Que el móvil no se bloquee mientras te guía'],
        ], [0.26, 0.42, 0.32]),
        ('tip', 'Ubicación en el móvil', 'Los navegadores solo permiten el GPS en páginas seguras (HTTPS). La versión publicada lo es. Si denegaste el permiso, actívalo en los ajustes del navegador para este sitio.'),
        ('note', 'iPhone y el Modo Rally', 'Safari en iPhone no deja que una web gire la pantalla sola: en el Modo Rally, gira tú el teléfono a horizontal (Atlas te lo recuerda).'),
    ]),
    # ------------------------------------------------------------------ 3
    ('Conociendo la interfaz', 'Cada elemento de la pantalla', [
        ('p', 'En el **ordenador**, el panel de Atlas está a la izquierda y los controles del mapa a la derecha. Los números de la imagen corresponden a la tabla.'),
        ('img', S + 'dashboard/01-inicio-escritorio.webp', 'Pantalla principal en el ordenador.', {'annotate': True, 'width': 1.0}),
        ('table', ['N.º', 'Elemento', 'Para qué sirve'], [
            ['1', 'Buscador', 'Busca ciudades, calles, lugares o coordenadas.'],
            ['2', 'Pestañas', 'Explorar, Ruta, Estilos, Guardado y Ajustes.'],
            ['3', 'Accesos rápidos', 'Saltar a Valencia, Buñol, Madrid o Barcelona.'],
            ['4', 'Puntos de interés', 'Mostrar gasolineras, talleres, restaurantes… de la zona.'],
            ['5', 'Perfil', 'Crear o abrir tu perfil local.'],
            ['6', 'Estilo del mapa', 'Cambiar el aspecto del mapa.'],
            ['7', 'Zoom', 'Acercar y alejar.'],
            ['8', 'Mi ubicación', 'Centrar el mapa en tu posición (pide permiso).'],
            ['9', 'Cargar calles', 'Descargar las calles reales de la zona que ves.'],
            ['10', 'Atribución', 'Créditos de los datos del mapa.'],
        ], [0.09, 0.27, 0.64]),
        ('p', 'Debajo de «Mi ubicación» hay dos botones más: **Volver a la ubicación seleccionada** y **Ajustar a la ruta** (encuadra toda la ruta).'),
        ('h', 'En el móvil'),
        ('p', 'El buscador y tu perfil están arriba; el panel con las pestañas aparece abajo y se desliza: arrastra el asa hacia arriba para verlo entero o hacia abajo para ver más mapa.'),
        ('imgrow', [
            (S + 'dashboard/02-inicio-movil.webp', 'Pantalla principal en el móvil.'),
            (S + 'navigation/10-ruta-movil.webp', 'Panel inferior desplegado (pestaña Ruta).'),
        ]),
        ('h', 'Las pestañas del panel'),
        ('table', ['Pestaña', 'Qué encontrarás'], [
            ['Explorar', 'Ficha del lugar elegido, accesos rápidos y puntos de interés.'],
            ['Ruta', 'Origen, paradas, destino, opciones, resumen e indicaciones.'],
            ['Estilos', 'Galería de los 10 estilos de mapa.'],
            ['Guardado', 'Favoritos, Historial Rally y búsquedas recientes.'],
            ['Ajustes', 'Perfil, apariencia, navegación, GPS, datos y «Acerca de».'],
        ], [0.22, 0.78]),
        ('tip', 'Con el teclado', 'En el ordenador puedes cambiar de pestaña con las flechas, Inicio y Fin.'),
    ]),
    # ------------------------------------------------------------------ 4
    ('Buscar lugares', 'Direcciones, calles y puntos de interés', [
        ('h', 'Usar el buscador'),
        ('steps', [
            'Pulsa el buscador y escribe al menos 3 letras («Buñol», «Calle Mayor», «gasolineras»…). No importan los acentos ni las mayúsculas.',
            'Aparecen los resultados mientras escribes. Cada uno indica su **tipo** (Municipio, Calle, Estación de tren…), dónde está y la distancia aproximada.',
            'Pulsa un resultado (o **Enter** para elegir el primero).',
        ]),
        ('img', S + 'dashboard/03-busqueda-resultados.webp', 'Resultados de búsqueda con tipo, zona y distancia.', {'annotate': True, 'width': 0.9}),
        ('h', 'La ficha del lugar'),
        ('p', 'Al elegir un resultado, el mapa se centra en él y la pestaña Explorar muestra su ficha con el nombre real, el tipo, la dirección y las coordenadas.'),
        ('img', S + 'dashboard/04-ficha-lugar.webp', 'Ficha de un lugar con sus acciones.', {'annotate': True, 'width': 0.9}),
        ('table', ['Botón', 'Qué hace'], [
            ['Ir aquí', 'Crea una ruta hasta este lugar.'],
            ['Desde aquí', 'Usa el lugar como punto de partida.'],
            ['Añadir parada', 'Lo añade como parada de la ruta actual.'],
            ['Cargar calles', 'Descarga las calles reales de la zona.'],
            ['Estrella', 'Lo guarda en tus favoritos con el nombre que elijas.'],
        ], [0.28, 0.72]),
        ('h', 'Lugares de interés'),
        ('p', 'En **Explorar → Puntos de interés** elige una categoría (Gasolineras, Talleres, Restaurantes, Aparcamientos, Hospitales y centros de salud…) para ver en el mapa los establecimientos reales de la zona. Vuelve a pulsarla para ocultarlos. También puedes escribir la categoría en el buscador, por ejemplo «restaurantes cerca».'),
        ('img', S + 'dashboard/05-lugares-interes.webp', 'Restaurantes reales de la zona, marcados en el mapa.', {'width': 0.9}),
        ('h', 'El menú del mapa'),
        ('p', 'Haz clic (o pulsa) en cualquier punto del mapa para ver sus coordenadas y estas opciones: **Ruta desde aquí**, **Ruta hasta aquí**, **Añadir como parada**, **Guardar como favorito** y **¿Qué hay aquí?** (muestra el nombre real del sitio).'),
        ('img', S + 'dashboard/06-menu-mapa.webp', 'Menú que aparece al pulsar en el mapa.', {'width': 0.9}),
        ('h', 'Cómo interpretar los resultados'),
        ('bullets', [
            'Los nombres salen tal cual figuran en OpenStreetMap. Una ciudad puede aparecer primero con su nombre local (por ejemplo «València»); al elegirla, Atlas muestra el nombre en español si existe.',
            'Un lugar sin nombre en OpenStreetMap aparece como «(sin nombre en OSM)».',
            'Tus favoritos y búsquedas recientes aparecen al instante, antes que los resultados de Internet.',
        ]),
    ]),
    # ------------------------------------------------------------------ 5
    ('Crear una ruta', 'Origen, destino, paradas y opciones', [
        ('h', 'Paso a paso'),
        ('steps', [
            'Abre la pestaña **Ruta**.',
            'Escribe el **origen** (A) y elige un resultado. Para salir desde donde estás, pulsa el icono de diana junto al campo («Usar mi ubicación como origen»).',
            'Escribe el **destino** (B). Atlas descarga las calles necesarias y calcula la ruta: verás el tiempo que lleva calculando.',
            'Elige las opciones: **Coche** o **A pie**, **Más rápida** o **Más corta**, y si quieres **Evitar autopistas y autovías**.',
            'Revisa el resumen y pulsa **Iniciar** para empezar la navegación.',
        ]),
        ('img', S + 'navigation/07-ruta-con-parada.webp', 'Ruta con una parada intermedia.', {'annotate': True, 'width': 1.0}),
        ('h', 'Añadir y ordenar paradas'),
        ('bullets', [
            '**Añadir parada** crea un campo nuevo (Parada 1, Parada 2…).',
            'Reordena con las flechas ↑ ↓ o arrastrando desde el asa de la izquierda.',
            '**Invertir** intercambia el origen y el destino.',
            'La ✕ de cada fila elimina ese punto; la estrella lo guarda en favoritos.',
            'En el mapa puedes arrastrar los marcadores A, 1, 2… y B para moverlos.',
        ]),
        ('h', 'Indicaciones paso a paso'),
        ('p', 'Debajo del resumen están todas las maniobras: giros, rotondas («toma la 2.ª salida»), autopistas, la llegada a cada parada y al destino, con la distancia de cada una.'),
        ('img', S + 'navigation/08-instrucciones.webp', 'Indicaciones paso a paso de la ruta.', {'width': 0.9}),
        ('h', 'Ejemplo completo'),
        ('p', 'En Buñol (Valencia), con los datos de demostración incluidos (**Ajustes → Cargar demo offline**):'),
        ('steps', [
            'Origen: escribe «Blasco» y elige **Avenida de Vicente Blasco Ibáñez**.',
            'Destino: escribe «Doctor Beltr» y elige **Avenida del Doctor Beltrán Báguena**.',
            '**Añadir parada** → escribe «Severo Ochoa» y elige **Calle de Severo Ochoa**.',
            'Atlas muestra la ruta en dos tramos (unos 1,2 km y 2 min en coche) con sus indicaciones.',
            'Pulsa **Iniciar** para navegar, o **▶** dentro de la navegación para ver una simulación.',
        ]),
        ('h', 'Modificar o cancelar'),
        ('bullets', [
            'Cambia cualquier campo o paradas y la ruta se recalcula sola.',
            '**Limpiar ruta** (al final del resumen) borra la ruta.',
            'Durante la navegación, **Salir de la navegación** (✕) la termina sin borrar la ruta.',
        ]),
        ('note', 'Por qué a veces tarda', 'Atlas calcula la ruta en tu dispositivo con datos que descarga en ese momento de servidores públicos de OpenStreetMap. Si están saturados, una ruta larga puede tardar decenas de segundos; a partir de 20 s, Atlas te lo indica.'),
        ('warn', 'Ruta aproximada', 'Si alguna descarga falla, Atlas calcula con lo que llegó y marca la ruta como **aproximada**. Si no hay datos de carreteras, no inventa una ruta: te explica el motivo.'),
    ]),
    # ------------------------------------------------------------------ 6
    ('Navegación GPS', 'Que Atlas te guíe', [
        ('h', 'Activar la ubicación'),
        ('p', 'Pulsa **Mi ubicación** para ver dónde estás (punto azul) o **Iniciar** en una ruta. La primera vez, el navegador te pedirá permiso: concédelo para este sitio.'),
        ('img', S + 'navigation/06b-mi-ubicacion.webp', 'Tu posición en el mapa tras pulsar «Mi ubicación».', {'annotate': True, 'width': 0.42}),
        ('h', 'La pantalla de navegación'),
        ('img', S + 'navigation/09-navegacion-escritorio.webp', 'Navegación en el ordenador.', {'annotate': True, 'width': 1.0}),
        ('table', ['Elemento', 'Qué indica o hace'], [
            ['Tarjeta superior', 'Próxima maniobra, distancia hasta ella y calle.'],
            ['Barra inferior', 'Velocidad, lo que queda (distancia, tiempo, hora de llegada), lo recorrido y el tiempo de viaje.'],
            ['‹  ›', 'Ver la maniobra anterior o la siguiente.'],
            ['▶', 'Simular el recorrido (×8), para ver la ruta antes de salir.'],
            ['Diana', 'Seguir mi ubicación GPS.'],
            ['Altavoz', 'Silenciar o activar la voz.'],
            ['Bandera', 'Abrir el Modo Rally (capítulo 8).'],
            ['✕', 'Salir de la navegación.'],
        ], [0.25, 0.75]),
        ('imgrow', [
            (S + 'navigation/11-navegacion-movil.webp', 'Navegación en el móvil.'),
            (S + 'navigation/12-navegacion-horizontal.webp', 'En horizontal: columna lateral compacta.'),
        ]),
        ('h', 'Orientación del mapa'),
        ('bullets', [
            '**Rumbo arriba**: el mapa gira con tu marcha y se inclina en perspectiva.',
            '**Norte arriba**: mapa plano con el norte hacia arriba.',
            '**Vista libre**: si mueves el mapa, puedes girarlo e inclinarlo; vuelve con **Recentrar** o, si está activado, a los 15 s sin tocarlo.',
            'La vista por defecto y el zoom se eligen en **Ajustes → Navegación**.',
        ]),
        ('h', 'Si te desvías'),
        ('p', 'Atlas detecta que te has salido de la ruta (también si vas en sentido contrario) y la **recalcula desde tu posición y en tu sentido de marcha**, conservando las paradas pendientes. Tolera las imprecisiones del GPS para no recalcular sin motivo.'),
        ('h', 'Velocidad y señal'),
        ('bullets', [
            'La velocidad sale del GPS. Si la señal es débil o antigua, verás «—» en lugar de un número.',
            'En túneles, Atlas estima tu avance hasta 30 segundos.',
            'Atlas no muestra límites de velocidad: no dispone de datos fiables. Respeta siempre la señalización.',
        ]),
        ('h', 'Simulación y conducción'),
        ('p', 'La simulación (▶) sirve para repasar la ruta. Si Atlas detecta que vas en coche, el botón ▶ se bloquea con un candado para que no sustituya tu posición real por accidente. Puedes cambiarlo en **Ajustes → GPS y movimiento**.'),
        ('warn', 'Seguridad al volante', 'Configura la ruta y la app **antes de iniciar la marcha**. No manipules el teléfono mientras conduces: si necesitas cambiar algo, detente en un lugar seguro. Atlas no sustituye a la señalización vial ni a tu criterio como conductor.'),
    ]),
    # ------------------------------------------------------------------ 7
    ('Favoritos', 'Tus lugares con nombre propio', [
        ('h', 'Guardar un lugar'),
        ('p', 'Puedes guardar un favorito desde varios sitios. En todos te pedirá un **nombre propio** (obligatorio, hasta 40 caracteres): «Casa», «Trabajo», «Gimnasio»…'),
        ('bullets', [
            'La **estrella** de la ficha de un lugar.',
            '**Guardar como favorito** en el menú del mapa.',
            'La estrella de una parada en la pestaña Ruta.',
            '**Guardar mi ubicación** en Guardado → Favoritos.',
        ]),
        ('img', S + 'dashboard/20-guardar-favorito.webp', 'Guardar un punto del mapa como favorito.', {'width': 0.9}),
        ('h', 'Consultarlos'),
        ('p', 'En la pestaña **Guardado** está la lista, con buscador y orden. En el mapa aparecen como estrellas (con su nombre al acercarte); el botón del ojo los muestra u oculta.'),
        ('imgrow', [
            (S + 'dashboard/18-favoritos-mapa.webp', 'Favoritos en el mapa.'),
            (S + 'dashboard/19-favoritos-lista.webp', 'Lista de favoritos en Guardado.'),
        ]),
        ('h', 'Acciones de cada favorito'),
        ('table', ['Acción', 'Qué hace'], [
            ['Ir a', 'Crea una ruta hasta él.'],
            ['Centrar el mapa', 'Lo muestra en el mapa.'],
            ['Editar', 'Cambia el nombre.'],
            ['Cambiar la ubicación', 'Aparece una mira en el centro del mapa: mueve el mapa hasta el sitio correcto y guarda.'],
            ['Eliminar', 'Lo borra (con confirmación).'],
        ], [0.3, 0.7]),
        ('tip', 'Atajo', 'Al escribir en el origen, el destino o una parada, tus favoritos aparecen entre los primeros resultados.'),
    ]),
    # ------------------------------------------------------------------ 8
    ('Modo Rally', 'Tu copiloto digital', [
        ('p', 'El Modo Rally muestra la misma ruta y la misma navegación como un **copiloto de rally**: te anticipa la próxima curva con su dirección, su ángulo y la distancia. Está pensado para el móvil en **horizontal** y en un soporte.'),
        ('h', 'Cómo acceder'),
        ('steps', [
            'Crea una ruta y pulsa **Iniciar**.',
            'Pulsa el botón de la **bandera** (Modo Rally).',
            'En el móvil, Atlas pide pantalla completa y horizontal. En iPhone, gira tú el teléfono.',
            'Para volver a la navegación normal, pulsa **Salir del modo rally** (✕): todo sigue igual.',
        ]),
        ('img', S + 'rally/13-rally-horizontal.webp', 'Modo Rally en un móvil en horizontal (simulación).', {'annotate': True, 'width': 1.0}),
        ('table', ['N.º', 'Zona', 'Qué indica'], [
            ['1', 'Velocidad', 'Tu velocidad en km/h según el GPS («—» si la señal no es fiable).'],
            ['2', 'Curva actual', 'Flecha con la forma de la curva, dirección y ángulo («IZQUIERDA 45°») y su clase («Curva suave»).'],
            ['3', 'Distancia', 'Metros hasta la curva, con barra de anticipación. Al acercarte pasa a «PREPARA» y después a «AHORA».'],
            ['4', 'Después', 'La siguiente curva, la secuencia de notas («IZQ 45 · IZQ 35 · 450 · LLEGADA») y los datos de la ruta.'],
        ], [0.08, 0.2, 0.72]),
        ('h', 'Cómo leer las curvas'),
        ('p', 'Atlas mide la geometría real de la carretera. El ángulo es el giro total de la curva; la clase resume lo cerrada que es:'),
        ('diagram', 'curvas', 'Clases de curva según su ángulo (y su radio, cuando se puede medir: se toma la más suave de las dos).'),
        ('bullets', [
            'Los ángulos se redondean de 5 en 5 hasta 45° y de 15 en 15 a partir de ahí. Un «≈» indica que el ángulo es aproximado.',
            'Dos curvas muy seguidas se leen juntas: «DER 60 Y IZQ 90».',
            'Los giros en cruces, rotondas, incorporaciones, salidas, paradas y la llegada aparecen como notas propias.',
            'Si te sales de la ruta verás «FUERA DE RUTA · Recalculando» y ninguna nota antigua.',
        ]),
        ('h', 'Botones de la barra superior'),
        ('p', 'Pausar la grabación (REC), mostrar el mapa, **pantalla limpia** (solo curva, velocidad y distancia), **color** (Rojo, Amarillo, Azul o Mono), **modo nocturno** (negro puro), voz, salir del Modo Rally y salir de la navegación.'),
        ('img', S + 'rally/14-rally-variante.webp', 'El mismo tramo con el color Amarillo.', {'width': 1.0}),
        ('h', 'Grabación y fin del recorrido'),
        ('bullets', [
            'Al entrar en el Modo Rally con el GPS real, Atlas **graba** tu recorrido (indicador REC). La simulación nunca se graba («SIM · NO SE REGISTRA»).',
            'Pulsa **Finalizar recorrido** para ver el informe.',
            'Si sales de la navegación sin finalizar, el recorrido queda pendiente: no se pierde. Si la app se cierra, se recupera al volver a abrirla.',
        ]),
        ('h', 'El informe y sus estadísticas'),
        ('img', S + 'rally/17-informe-completo.webp', 'Informe de un recorrido (datos de ejemplo calculados por Atlas).', {'width': 0.95}),
        ('table', ['Dato', 'Significado'], [
            ['Mapa', 'Tu trazado real coloreado por velocidad y la ruta planificada en discontinuo.'],
            ['Perfil de velocidades', 'Porcentaje del tiempo en movimiento en cada intervalo (0–60, 60–100, 100–200, 200–250 y 250 km/h o más). Suma 100 %.'],
            ['Velocidad media', 'Distancia entre la duración total.'],
            ['Media en movimiento', 'Sin contar el tiempo parado.'],
            ['Velocidad máxima', 'La mayor velocidad mantenida en lecturas fiables (un pico aislado no cuenta).'],
            ['Calidad de los datos', 'Avisos sobre lecturas descartadas o huecos del GPS.'],
        ], [0.3, 0.7]),
        ('note', 'Datos insuficientes', 'Si hay muy pocas lecturas válidas (menos de 1 minuto en movimiento, por ejemplo), Atlas no muestra velocidades y solo da un aviso: prefiere no mostrar cifras poco fiables.'),
        ('h', 'Guardar y consultar recorridos'),
        ('steps', [
            'En el informe, pulsa **Guardar recorrido** y ponle un nombre.',
            'Encuéntralo en **Guardado → Historial Rally**: búscalo, ábrelo, renómbralo o elimínalo.',
        ]),
        ('img', S + 'rally/15-historial-rally.webp', 'Historial Rally en la pestaña Guardado.', {'width': 0.9}),
        ('tip', 'Exportar GPX', 'En un recorrido guardado, pulsa **Exportar GPX** para llevar tu trazado a otras apps. El archivo se genera en tu dispositivo, sin enviar nada.'),
        ('warn', 'Respeta las normas', 'El Modo Rally es una ayuda de lectura de la carretera, no una invitación a correr. Los informes son descriptivos: no hay récords ni comparaciones. Cumple siempre los límites de velocidad y las normas de tráfico.'),
    ]),
    # ------------------------------------------------------------------ 9
    ('Personalización', 'Estilos, temas y ajustes', [
        ('h', 'Estilos de mapa'),
        ('p', 'En la pestaña **Estilos** (o con el botón de capas del mapa) eliges entre 10 estilos, agrupados en Clásicos, Realistas, Oscuros, Futuristas y Creativos. Cambiar de estilo no altera tu búsqueda, tu ruta ni tus paradas. El color de los botones de Atlas se adapta al estilo elegido.'),
        ('img', S + 'settings/21-galeria-estilos.webp', 'Galería de estilos.', {'width': 0.9}),
        ('imgrow', [
            (S + 'settings/tema-dark-premium.webp', 'Oscuro Premium'),
            (S + 'settings/tema-cyberpunk.webp', 'Cyberpunk'),
            (S + 'settings/tema-blueprint.webp', 'Blueprint'),
        ]),
        ('imgrow', [
            (S + 'settings/tema-satellite.webp', 'Satélite'),
            (S + 'settings/tema-fantasy.webp', 'Fantasía'),
            (S + 'settings/tema-retro-arcade.webp', 'Retro Arcade'),
        ]),
        ('imgrow', [
            (S + 'settings/tema-topographic.webp', 'Topográfico'),
            (S + 'settings/tema-hand-drawn.webp', 'Dibujo a mano'),
            (S + 'settings/tema-minimal.webp', 'Minimalista'),
        ]),
        ('h', 'Ajustes'),
        ('p', 'La pestaña **Ajustes** reúne todas las opciones. Se aplican al momento y se guardan en tu dispositivo.'),
        ('imgrow', [
            (S + 'settings/24a-ajustes-apariencia.webp', 'Apariencia'),
            (S + 'settings/24b-ajustes-navegacion.webp', 'Navegación'),
        ]),
        ('table', ['Categoría', 'Opciones'], [
            ['Apariencia', 'Tema de la interfaz (Claro, Oscuro, Automático), estilo del mapa, mapa nocturno automático (de 20:00 a 7:00), mostrar etiquetas, color y modo nocturno del Modo Rally.'],
            ['Navegación', 'Vista al navegar (Rumbo arriba o Norte arriba), zoom (Lejos a Muy cerca), volver a seguir automáticamente, indicaciones adicionales, guía por voz, medio de transporte y tipo de ruta por defecto, evitar autopistas, pantalla limpia y mapa en el Modo Rally.'],
            ['GPS y movimiento', 'Alta precisión al navegar (más batería) y bloquear ▶ mientras conduces.'],
            ['Datos y almacenamiento', 'Espacio usado; eliminar recorridos o favoritos y restablecer ajustes (con confirmación); cargar calles automáticamente; cargar la demo offline; vaciar caché; editor de mapas personalizados.'],
            ['Acerca de Atlas', 'Versión, compilación, fuentes y licencias de los datos.'],
        ], [0.26, 0.74]),
        ('imgrow', [
            (S + 'settings/24c-ajustes-gps-y-movimiento.webp', 'GPS y movimiento'),
            (S + 'settings/24d-ajustes-datos-y-almacenamiento.webp', 'Datos y almacenamiento'),
        ]),
        ('h', 'Mapas personalizados'),
        ('p', 'En **Ajustes → Editor de mapas personalizados** puedes cargar una imagen (PNG, JPG o WebP), calibrarla con puntos de referencia, dibujar nodos y vías con tus propios nombres, calcular rutas en ella y exportarla o importarla como archivo JSON. La imagen nunca sale de tu dispositivo.'),
        ('img', S + 'settings/25-editor-mapas.webp', 'Editor de mapas personalizados.', {'width': 0.9}),
    ]),
    # ------------------------------------------------------------------ 10
    ('Perfil', 'Tu perfil local', [
        ('h', 'Crear tu perfil'),
        ('steps', [
            'Pulsa el **avatar** de la esquina superior (o la tarjeta del perfil en Ajustes).',
            'Escribe un nombre o apodo (de 1 a 30 caracteres; no tiene que ser real) y pulsa **Crear perfil**.',
            'Para añadir una foto, pulsa **Elegir foto**, encuádrala con el zoom y arrastrando, y pulsa **Usar foto**. Se reduce y se guarda en tu dispositivo.',
            'Con **Editar perfil** cambias el nombre; también puedes cambiar o quitar la foto.',
        ]),
        ('imgrow', [
            (S + 'profile/22-crear-perfil.webp', 'Crear el perfil.'),
            (S + 'profile/23-perfil.webp', 'Perfil con estadísticas locales.'),
        ]),
        ('p', 'El perfil muestra datos de este dispositivo: favoritos, recorridos guardados y kilómetros. **Se guarda únicamente en tu dispositivo**: no hay correo, contraseña ni servidor.'),
    ]),
    # ------------------------------------------------------------------ 11
    ('Uso sin Internet', 'Qué funciona sin conexión', [
        ('p', 'Atlas guarda en tu dispositivo la aplicación, el mapa que ya has visto y tus datos. Sin conexión puedes seguir usando buena parte de la app.'),
        ('diagram', 'offline', 'Qué funciona con y sin conexión.'),
        ('h', 'Qué se queda guardado en tu dispositivo'),
        ('bullets', [
            'La aplicación (tras la primera visita).',
            'Las teselas del mapa que ya viste (hasta 14 días).',
            'Las calles y lugares descargados (hasta 7 días).',
            'Tus favoritos, búsquedas recientes, perfil, foto y ajustes.',
            'Tus recorridos del Historial Rally.',
        ]),
        ('h', 'Al recuperar la conexión'),
        ('p', 'Lo que falte se descarga cuando lo necesites (al mover el mapa o calcular una ruta).'),
        ('tip', 'Pruébalo sin conexión', 'En **Ajustes → Cargar demo offline (Buñol)** se cargan calles y lugares reales de Buñol incluidos en la app: puedes buscar y calcular rutas allí sin Internet (las teselas del fondo sí necesitan conexión la primera vez).'),
        ('warn', 'Limitaciones', 'La primera visita necesita conexión. Sin Internet no puedes buscar lugares nuevos ni calcular rutas por zonas cuyas calles no se hayan descargado. En algunos modos privados del navegador, lo guardado solo dura la sesión.'),
    ]),
    # ------------------------------------------------------------------ 12
    ('Solución de problemas', 'Qué hacer cuando algo no va', [
        ('problem', 'El GPS no funciona', 'Permiso de ubicación denegado, ubicación desactivada en el dispositivo o señal débil (interiores, túneles).',
            ['Comprueba que la ubicación del dispositivo está activada.', 'En los ajustes del navegador, permite la ubicación para el sitio de Atlas y recarga la página.', 'Sal al exterior o espera unos segundos a que mejore la señal; «—» en la velocidad indica señal poco fiable.'],
            'Si con el permiso concedido nunca aparece tu posición.'),
        ('problem', 'Atlas no encuentra una dirección', 'Texto demasiado corto, el lugar no tiene ese nombre en OpenStreetMap o no hay conexión.',
            ['Escribe al menos 3 letras y prueba sin el número de portal.', 'Prueba con el nombre del municipio o una calle cercana, o pulsa en el mapa y usa «¿Qué hay aquí?».', 'Comprueba la conexión a Internet.'],
            'Si un lugar conocido no aparece nunca (puede faltar en OpenStreetMap).'),
        ('problem', 'No aparece una ruta', 'Los servidores públicos de mapas están saturados, el destino no tiene acceso por carretera, o la ruta es demasiado larga.',
            ['Espera: con los servidores lentos, Atlas te indica el tiempo que lleva calculando.', 'Comprueba el medio (Coche o A pie) y desactiva «Evitar autopistas» si no hay alternativa.', 'Divide un viaje muy largo (más de ~300 km) con paradas intermedias.'],
            'Si nunca aparece la ruta entre dos puntos cercanos y accesibles.'),
        ('problem', 'La navegación se detiene o no avanza', 'Señal GPS perdida, el navegador ha pausado la página o has salido de la ruta.',
            ['Mantén Atlas en primer plano mientras navegas.', 'Comprueba que «Seguir mi ubicación GPS» está activo.', 'Si estás fuera de la ruta, espera unos segundos al recálculo.'],
            'Si se detiene con buena señal y la app en primer plano.'),
        ('problem', 'El mapa no carga (cuadros grises)', 'Sin conexión, servidor de teselas lento o estilo que depende de un proveedor no disponible.',
            ['Comprueba la conexión.', 'Cambia a otro estilo de mapa (por ejemplo Clásico).', 'Recarga la página.'],
            'Si ningún estilo carga con buena conexión.'),
        ('problem', 'La aplicación va lenta', 'Muchas calles cargadas en memoria, estilos con efectos o un dispositivo antiguo.',
            ['Usa un estilo sencillo (Clásico o Minimalista).', 'En Ajustes → Datos, vacía la caché.', 'Cierra otras pestañas o apps.'],
            'Si va lenta incluso con el estilo Clásico.'),
        ('note', 'Contactar con soporte', 'Atlas aún no tiene un canal de soporte oficial (correo o formulario). Consulta el capítulo 15.'),
    ]),
    # ------------------------------------------------------------------ 13
    ('Seguridad y privacidad', 'Tus datos y un uso responsable', [
        ('warn', 'Antes de conducir', 'Configura la ruta y maneja la aplicación **antes de iniciar la marcha**. **No manipules el teléfono mientras conduces.** Usa un soporte homologado. Atlas no sustituye a la señalización vial ni al criterio del conductor: ante cualquier contradicción, manda la señalización.'),
        ('h', 'Permisos de ubicación'),
        ('p', 'Atlas solo usa el GPS cuando tú lo pides y nunca en segundo plano. Tu ubicación se procesa en tu dispositivo y **no se envía a ningún servidor de Atlas**. Puedes retirar el permiso en cualquier momento desde los ajustes del navegador.'),
        ('h', 'Qué datos se guardan y dónde'),
        ('table', ['Dato', 'Dónde'], [
            ['Favoritos, búsquedas recientes, perfil y ajustes', 'En tu dispositivo (almacenamiento del navegador).'],
            ['Foto de perfil y recorridos', 'En tu dispositivo (base de datos del navegador).'],
            ['Mapa y calles vistos', 'Caché del navegador (caduca sola).'],
        ], [0.45, 0.55]),
        ('p', 'Para mostrar el mapa y buscar, tu navegador pide datos a servicios de mapas (OpenStreetMap, Esri, OpenTopoMap): como en cualquier web de mapas, esos servicios reciben la zona consultada. Atlas no envía estadísticas de uso.'),
        ('h', 'Buenas prácticas'),
        ('bullets', [
            'Protege tu dispositivo con bloqueo de pantalla: los datos locales no van cifrados por Atlas.',
            'Ten en cuenta que tus favoritos pueden revelar tu domicilio: ponles nombres discretos si compartes el dispositivo.',
            'Mantén el navegador actualizado.',
        ]),
    ]),
    # ------------------------------------------------------------------ 14
    ('Preguntas frecuentes', '', [
        ('qa', '¿Atlas es gratis?', 'Sí. Todo es gratuito y no necesita cuenta.'),
        ('qa', '¿Necesito crear una cuenta?', 'No. Atlas no tiene cuentas: tus datos se guardan solo en tu dispositivo.'),
        ('qa', '¿Atlas envía mi ubicación a algún sitio?', 'No. La ubicación se usa en tu dispositivo y solo cuando tú la pides.'),
        ('qa', '¿De dónde salen los mapas y los nombres?', 'De OpenStreetMap (datos y nombres) y de los servicios de teselas de OpenStreetMap, Esri y OpenTopoMap. Puedes ver todas las fuentes en Ajustes → Acerca de Atlas.'),
        ('qa', '¿Tiene tráfico en tiempo real o límites de velocidad?', 'No. Atlas no dispone de esos datos. Tampoco tiene en cuenta restricciones de giro ni carriles.'),
        ('qa', '¿Hasta qué distancia calcula rutas?', 'Hasta unos 300 km en coche y unos 25 km a pie. Para viajes más largos, añade paradas intermedias.'),
        ('qa', '¿Por qué una ruta tarda en aparecer?', 'Atlas descarga en el momento las calles de servidores públicos de OpenStreetMap; si están saturados, tarda más.'),
        ('qa', '¿La voz lee las notas del Modo Rally?', 'No: la voz lee las indicaciones normales de navegación.'),
        ('qa', '¿Se graban mis recorridos siempre?', 'Solo en el Modo Rally con el GPS real, y solo se guardan en el Historial si tú pulsas «Guardar recorrido». La simulación nunca se graba.'),
        ('qa', '¿Puedo usar Atlas sin conexión?', 'En parte: la app, el mapa ya visto, tus datos y las rutas por calles ya descargadas. Ver el capítulo 11.'),
        ('qa', '¿Cómo borro mis datos?', 'En Ajustes → Datos y almacenamiento puedes eliminar recorridos y favoritos o restablecer los ajustes. También puedes borrar los datos del sitio desde el navegador.'),
        ('qa', '¿Funciona igual en iPhone?', 'Sí, con una diferencia: en el Modo Rally tendrás que girar tú el teléfono a horizontal.'),
    ]),
    # ------------------------------------------------------------------ 15
    ('Soporte y versión', 'Información de la versión y cómo informar de errores', [
        ('h', 'Versión'),
        ('p', 'Puedes ver la versión exacta en **Ajustes → Acerca de Atlas**: número de versión, identificador de compilación y fecha. Este manual corresponde a la versión **0.0.0** de diciembre de 2026.'),
        ('img', S + 'settings/24e-ajustes-acerca-de-atlas.webp', 'Ajustes → Acerca de Atlas.', {'width': 0.6}),
        ('h', 'Informar de un error'),
        ('p', 'Cuando informes de un problema, indica:'),
        ('bullets', [
            'La versión y la compilación (Ajustes → Acerca de Atlas).',
            'El dispositivo, el sistema y el navegador.',
            'Qué hacías, qué esperabas y qué pasó (si puedes, una captura de pantalla).',
            'Si el error es de una ruta: el origen y el destino.',
        ]),
        ('h', 'Ayuda y soporte'),
        ('p', 'Atlas es un proyecto desarrollado por **Jorge Ferrer Gil**. Por ahora **no existe un canal de soporte oficial** (correo, teléfono o formulario). La única vía de contacto publicada por el proyecto es la del autor en su portafolio: **ferrerversion.github.io/FerrerVersion**.'),
        ('note', 'Licencias', 'Datos © colaboradores de OpenStreetMap (ODbL 1.0). Teselas: OpenStreetMap, Esri y OpenTopoMap (CC-BY-SA). Búsqueda: Photon (komoot) y Nominatim (OSMF). Tipografías con licencia SIL Open Font License.'),
    ]),
]
