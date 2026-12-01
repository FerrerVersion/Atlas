# Atlas · Catálogo de funcionalidades

Una ficha por función, comprobada contra el código el 1/12/2026. Vuelta al [dossier maestro](ATLAS_MASTER_DOSSIER.md).

**Estados:**

- **Publicado:** en la web pública.
- **Sin publicar:** implementado y probado, pero solo en local.
- **Parcial**, **Planificado** y **No implementado.**

---

## A. Mapa y exploración

### A1. Mapa interactivo · Publicado

- **Dónde:** pantalla principal; los controles, a la derecha (en el móvil, en columna).
- **Qué hace:** muestra el mapa con el estilo elegido; zoom con botones, rueda o pellizco; arrastre.
- **Controles** (etiquetas reales):
  - «Cambiar estilo del mapa»;
  - «Acercar» y «Alejar»;
  - «Mi ubicación»;
  - «Volver a la ubicación seleccionada»;
  - «Ajustar a la ruta»;
  - «Cargar calles reales de esta zona».
- **Dependencias:** Leaflet y React-Leaflet; teselas de OSM, Esri u OpenTopoMap.
- **Limitaciones:** teselas ráster (sin vectoriales); la rotación es por CSS 3D.
- **Código:** `components/map/MapView.tsx`, `MapControls.tsx`, `ThemedTileLayers.tsx`.

### A2. Búsqueda · Publicado

- **Dónde:** el buscador «Busca ciudades, calles, lugares…».
- **Qué encuentra:**
  - ciudades, municipios, barrios, calles, POIs y coordenadas;
  - categorías («gasolineras», «restaurantes cerca»);
  - favoritos e historial.
- **Cómo funciona:**
  - en dos fases: lo local al instante y el servidor después;
  - normaliza acentos y mayúsculas;
  - quita duplicados;
  - cada resultado muestra el tipo («Municipio», «Calle»…), la zona y la distancia.
- **Opciones:** Enter elige el primer resultado.
- **Dependencias:** Photon (autocompletado) y Nominatim (búsqueda completa).
- **Limitaciones:** Photon muestra el nombre local («València») hasta que se elige el lugar.
- **Código:** `features/search/`, `features/geocoding/`, `components/search/`.

### A3. Ficha de lugar · Publicado

- **Dónde:** pestaña Explorar, al elegir un resultado.
- **Qué muestra:** el nombre real de OSM, el tipo, la dirección y las coordenadas (copiables).
- **Acciones:** «Ir aquí», «Desde aquí», «Añadir parada», «Cargar calles», guardar en favoritos (estrella) y cerrar.
- **Código:** `components/explore/`.

### A4. Accesos rápidos · Publicado

- **Dónde:** pestaña Explorar.
- **Qué hace:** botones para Valencia, Buñol, Madrid y Barcelona.

### A5. Puntos de interés · Publicado

- **Dónde:** Explorar → «Puntos de interés».
- **Categorías (12):**
  - Gasolineras, Talleres, Concesionarios y garajes, Tiendas;
  - Restaurantes, Aparcamientos, Aeropuertos, Puertos;
  - Lugares emblemáticos, Hospitales y centros de salud, Comisarías, Barrios.
- **Cómo funciona:** se descargan de OSM (Overpass) para la zona visible; los que no tienen nombre aparecen como «(sin nombre en OSM)».
- **Código:** `features/poi/poiTypes.ts`, `hooks/usePoiLoader.ts`.

### A6. Menú del mapa · Publicado

- **Dónde:** clic (ordenador) o pulsación (móvil) en el mapa.
- **Opciones:**
  - coordenadas;
  - «Ruta desde aquí» y «Ruta hasta aquí»;
  - «Añadir como parada»;
  - «Guardar como favorito»;
  - «¿Qué hay aquí?» (nombre real vía Nominatim).
- **Código:** `components/map/MapContextPopup.tsx`.

### A7. Mi ubicación · Publicado

- **Cómo funciona:** solo a petición; se usa precisión normal fuera de la navegación.
- **Si se deniega el permiso:** se explica cómo activarlo y la app sigue funcionando.
- **Privacidad:** la ubicación nunca se envía a ningún servidor.
- **Código:** `hooks/useGeolocation.ts`.

---

## B. Rutas y navegación

### B1. Planificador de rutas · Publicado

- **Dónde:** pestaña Ruta.
- **Campos:**
  - Origen (A), Paradas (1, 2…), Destino (B);
  - en cada fila: «Usar mi ubicación como origen», guardar en favoritos, subir, bajar y eliminar.
- **Acciones:** «Añadir parada», «Invertir», arrastrar para reordenar.
- **Opciones:**
  - Coche o A pie;
  - Más rápida o Más corta;
  - Evitar autopistas y autovías.
- **Resumen:** duración, distancia, hora de llegada, tramos, velocidad media, número de indicaciones; «Iniciar» y «Limpiar ruta».
- **Motor:** A\* sobre el grafo OSM (ver el dossier, §5).
- **Limitaciones:**
  - unos 300 km en coche y 25 km a pie;
  - sin restricciones de giro;
  - una ruta «aproximada» si falló la descarga de algún dato.
- **Código:** `features/routing/`, `components/navigation/RoutePanel.tsx`, `WaypointList.tsx`, `RouteSummary.tsx`.

### B2. Indicaciones paso a paso · Publicado

- **Dónde:** pestaña Ruta → «Indicaciones paso a paso».
- **Tipos:** giros (suaves, normales y bruscos), bifurcaciones, rotondas («toma la 5.ª salida»), autopistas, paradas y llegada.
- **Código:** `features/routing/routeInstructions.ts`.

### B3. Modo navegación · Publicado (probado con GPS simulado)

- **Dónde:** botón «Iniciar».
- **Elementos:**
  - tarjeta de la próxima maniobra (distancia, maniobra, vía);
  - barra inferior: velocidad, lo que queda, llegada, recorrido, tiempo;
  - «Maniobra anterior» y «Maniobra siguiente»;
  - ▶ «Simular recorrido» (×8);
  - «Seguir mi ubicación GPS»;
  - voz («Silenciar» / «Activar voz»);
  - «Modo Rally»;
  - «Salir de la navegación».
- **Cámara:** Rumbo arriba, Norte arriba o libre; «Girar el mapa a la izquierda o a la derecha», «Inclinar o aplanar el mapa», «Recentrar».
- **Horizontal:** columna lateral compacta; girar el teléfono no reinicia nada.
- **Desvíos:** recálculo desde la posición actual y en el sentido de la marcha.
- **Voz:** síntesis local del navegador.
- **Pantalla:** se mantiene encendida.
- **Código:** `components/navigation/NavigationHUD.tsx`, `features/navigation/*`, `hooks/useNavigationRunner.ts`.

### B4. ▶ bloqueado al conducir · Publicado

- **Qué hace:** si se detecta que vas en coche (≥ 25 km/h sostenidos), la simulación no se puede iniciar.
- **Dónde se desactiva:** Ajustes → GPS y movimiento.
- **Código:** `features/navigation/motion.ts`.

---

## C. Modo Rally

### C1. Copiloto Rally · Publicado (probado con GPS simulado)

- **Dónde:** botón de bandera durante la navegación.
- **Qué muestra:**
  - velocidad;
  - curva actual (flecha, dirección, ángulo y clase);
  - distancia con barra de anticipación («PREPARA», «AHORA»);
  - la siguiente curva;
  - la secuencia de notas;
  - restante, llegada, vía, tiempo y total.
- **Controles:** pausa del registro (REC), mapa, pantalla limpia, color (Rojo, Amarillo, Azul, Mono), modo nocturno, voz, «Salir del modo rally», «Salir de la navegación» y «Finalizar recorrido».
- **Ajustes relacionados:** color, Rally nocturno, pantalla limpia y «Mostrar el mapa en el Modo Rally».
- **Limitaciones:** sin rasante ni firme; la voz no lee las notas.
- **Código:** `components/rally/RallyHUD.tsx`, `features/navigation/pacenotes.ts`, `telemetry.ts`.

### C2. Registro e informe de recorrido · Publicado

- **Grabación:** se graba con el GPS real al activar el Modo Rally; nunca en simulación («SIM · NO SE REGISTRA»).
- **Informe:**
  - mapa con el trazado coloreado por velocidad y la ruta planificada;
  - perfil de velocidades (5 intervalos; suma 100,0 %);
  - distancia, duración, media, media en movimiento, máxima sostenida, en movimiento, detenido, inicio y fin;
  - calidad de los datos.
- **Acciones:** «Guardar recorrido» con un nombre; si ya está guardado: Renombrar, Exportar GPX (Premium, sin publicar), Eliminar y Cerrar.
- **Código:** `hooks/useRallyRecorder.ts`, `features/rally/tripStats.ts`, `components/rally/TripReport.tsx`.

### C3. Historial Rally · Publicado

- **Dónde:** pestaña Guardado → «Historial Rally».
- **Opciones:** buscar, ordenar, abrir, renombrar y eliminar.
- **Almacenamiento:** IndexedDB (`atlas-rally`), con un máximo de 300 recorridos.
- **Código:** `features/rally/tripStore.ts`, `components/rally/RallyHistory.tsx`.

---

## D. Datos personales

### D1. Favoritos · Publicado

- **Cómo se guardan:**
  - desde la ficha de un lugar (estrella);
  - desde el menú del mapa («Guardar como favorito»);
  - desde una parada de la ruta;
  - con «Guardar mi ubicación».
- **Nombre:** propio y obligatorio, hasta 40 caracteres; un nombre repetido se avisa.
- **Gestión** (pestaña Guardado):
  - buscar por nombre y ordenar;
  - «Ir a» (ruta hasta él);
  - «Centrar el mapa en»;
  - «Editar» el nombre;
  - «Cambiar la ubicación» (mira en el centro del mapa);
  - «Eliminar»;
  - mostrar u ocultar en el mapa (botón del ojo).
- **Como parada:** también se puede usar desde la pestaña Ruta: al escribir en un campo de la ruta, los favoritos aparecen entre los resultados.
- **En el mapa:** estrellas con el acento del tema; el nombre aparece con zoom ≥ 15.
- **Código:** `features/favorites/`, `components/favorites/`.

### D2. Historial de búsqueda · Publicado

- **Qué guarda:** las últimas búsquedas (25 como máximo).
- **Dónde:** pestaña Guardado → «Historial», con opción de borrarlo.

### D3. Perfil local · Publicado

- **Dónde:** el avatar de la cabecera, o Ajustes → la tarjeta del perfil.
- **Crear:** nombre de 1 a 30 caracteres (puede ser un apodo).
- **Foto:** «Elegir foto», encuadre con zoom y arrastre, cambiar y quitar.
- **Estadísticas:** favoritos, recorridos guardados, km y última modificación.
- **Privacidad:** el perfil se guarda únicamente en el dispositivo.
- **Código:** `features/profile/`, `components/profile/`.

---

## E. Personalización

### E1. Estilos de mapa (10) · Publicado

- **Dónde:** pestaña Estilos (galería por grupos: Clásicos, Realistas, Oscuros, Futuristas y Creativos) o el botón de capas.
- **Qué no cambia:** cambiar de estilo no altera la búsqueda, la ruta ni las paradas.
- **Código:** `features/themes/`.

### E2. Ajustes · Publicado

Pestaña Ajustes, en este orden: tarjeta del perfil, «Cuenta y nube» (solo con la nube configurada) y cinco categorías.

| Categoría | Opciones |
|---|---|
| **Apariencia** | Tema de la interfaz (Claro, Oscuro, Automático); Estilo del mapa; Mapa nocturno automático (de 20:00 a 7:00 usa Oscuro Premium); Mostrar etiquetas; Color del Modo Rally; Modo Rally nocturno |
| **Navegación** | Vista al navegar (Rumbo arriba, Norte arriba); Zoom al navegar (Lejos, Medio, Cerca, Muy cerca); Volver a seguir automáticamente; Indicaciones adicionales; Guía por voz; Medio de transporte por defecto; Tipo de ruta; Evitar autopistas y autovías; Modo Rally: Pantalla limpia y Mostrar el mapa |
| **GPS y movimiento** | Alta precisión al navegar; Bloquear ▶ mientras conduces |
| **Datos y almacenamiento** | Favoritos, recorridos, espacio y total usado; Eliminar recorridos guardados, Eliminar favoritos, Restablecer ajustes (con confirmación); Cargar calles automáticamente; vías en memoria; Cargar demo offline (Buñol); Vaciar caché; Editor de mapas personalizados |
| **Acerca de Atlas** | Versión, commit y fecha de compilación; fuentes y licencias |

**Código:** `components/settings/SettingsPanel.tsx`.

### E3. Editor de mapas personalizados · Publicado

- **Dónde:** `/custom` (Ajustes → «Editor de mapas personalizados»).
- **Qué hace:**
  - carga una imagen PNG, JPG o WebP de 15 MB como máximo (nunca sale del navegador);
  - calibración con puntos de referencia;
  - nodos y vías con nombre libre;
  - ruta A\*;
  - exportar e importar JSON.
- **Limitaciones:** proyección plana local; tramos rectos; no se superpone al mapa real.
- **Código:** `features/customMap/`, `components/customMap/`.

### E4. Demo offline · Publicado

- **Qué es:** un extracto real de OSM de Buñol (calles y POIs) para probar sin red.
- **Dónde:** Ajustes → Datos y almacenamiento.

---

## F. Atlas Cloud y Premium (sin publicar)

> Solo aparecen si la app se compila con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Están probados contra la pila local de Supabase; no hay proyecto en producción.

| Función | Dónde | Detalle |
|---|---|---|
| F1 · Cuenta | Ajustes → «Cuenta y nube» | Entrar o «Crear cuenta» (consentimiento), confirmación por correo, «¿Has olvidado la contraseña?», bloqueo tras 5 fallos |
| F2 · Seguridad de la cuenta | Cuenta → «Seguridad» | Activar o desactivar la verificación en dos pasos (QR y clave); «Cerrar sesión en todos los dispositivos»; «Cerrar sesión y borrar los datos de este dispositivo» |
| F3 · Eliminar la cuenta | Cuenta | Contraseña (y código), escribir «ELIMINAR»; no toca los datos locales |
| F4 · Perfil en la nube | «Perfil en la nube» | «Subir mi perfil» y «Actualizar perfil en la nube» (también sin Premium) |
| F5 · Sincronización | «Sincronización» | «Activar sincronización» → vista previa de lo que hay en el dispositivo y elección de tipos → «Subir y activar». Estado («Al día», pendientes, errores, avisos de conflicto); «Sincronizar ahora»; «Comprobar la nube»; «Qué se sincroniza»; «Desactivar sincronización». Requiere Premium |
| F6 · Premium | «Atlas Premium» | Funciones, plan mensual o anual, «Suscribirme» (Stripe Checkout), «Gestionar suscripción» (portal), «Restaurar acceso» |
| F7 · Privacidad | «Privacidad y datos» | Explicación y «Descargar mis datos de la nube» (JSON) |
| F8 · Exportar GPX | Informe de un recorrido guardado | GPX 1.1 con segmentos separados en los huecos del GPS; requiere Premium |

---

## G. No implementado o planificado

| Función | Estado |
|---|---|
| Vehículos (registrar y asociar a recorridos) | Parcial: solo la tabla en la base de datos |
| Rally Pro, análisis avanzado, mapas avanzados, planificación avanzada | Planificado: aparecen como «próximamente» en Premium, sin código |
| Tráfico en tiempo real, restricciones de giro, carriles, límites de velocidad | No implementado |
| Perfil de bicicleta | Pendiente (README) |
| Importar .osm, .pbf y GeoJSON | Pendiente (README) |
| Superponer el mapa personalizado sobre el mapa real | Pendiente (README) |
| Notas Rally por voz, rasante y firme | No implementado |
