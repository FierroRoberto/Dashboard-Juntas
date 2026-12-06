# Decisiones técnicas

| # | Decisión | Por qué |
|---|---|---|
| 1 | Next.js (App Router) con `output: 'export'` | Pedido explícito de Next.js; la exportación estática garantiza que no exista backend que pueda recibir el archivo y permite publicar en GitHub Pages, Vercel o Netlify. |
| 2 | Procesamiento en un **Web Worker** | Leer y validar el libro no congela la interfaz; el Worker se crea por archivo y se termina al acabar. |
| 3 | **ExcelJS** para `.xlsx` | Probado con el archivo real (0.4 s): da valores, estilos, bordes, combinadas, notas, ocultos y formato condicional. |
| 4 | **SheetJS** (0.20.3, CDN oficial) para `.xlsb` | Única librería madura de navegador para el binario. La 0.18.5 de npm tiene vulnerabilidades conocidas. |
| 5 | Imágenes leídas directamente del ZIP | ExcelJS no expone el vínculo de las imágenes (necesario para descartar botones de navegación) y SheetJS Community no lee imágenes. Los dibujos son XML tanto en `.xlsx` como en `.xlsb`, así que un solo código sirve para ambos. Para `.xlsb` se lee `workbook.bin` (registros BIFF12 `BrtBundleSh`) para ubicar cada hoja. |
| 6 | Texto formateado con **SSF** (motor de SheetJS) y meses en español | Mismo resultado que Excel en México ("$1,663,341.00", "16.1 %", "nov-26"). |
| 7 | **Manifiesto** de 17 hojas sin rangos fijos | Cada hoja se reconoce por nombre normalizado y por los encabezados de su tabla; si el mes siguiente se mueve una fila, sigue funcionando. |
| 8 | La **primera hoja** es siempre el Tablero General | Decisión de Roberto (5-dic-2026): el nombre puede variar ("tablero_general", "Tablero General"…). |
| 9 | Detección de **bloques** por regiones conectadas | Separa tablas principales y de comentarios aunque compartan filas (Efectividad Norte, DN Centro, Familias Centro). |
| 10 | Tabla de comentarios **opcional** y sin aviso | Decisión de Roberto: si falta o le falta una columna, la hoja no tiene panel; no se bloquea ni se avisa (solo consola). |
| 11 | Filas/columnas **ocultas** no se muestran en tablas principales | Decisión de Roberto (columna D auxiliar de Cartera). La tabla de comentarios conserva sus 4 columnas aunque una esté oculta: en Cartera la columna oculta D contiene "Tiempo Estimado". |
| 12 | Unificación **vertical** con columnas alineadas por encabezado | Norte primero y Centro después, orden original, sin columna "Zona". Equivalencias declaradas cuando los nombres difieren (DN: "% Cub Cuota" = "Venta"); el encabezado muestra ambas etiquetas. Si no se encuentran los encabezados, se muestran las dos tablas por separado en lugar de mezclar a ciegas. |
| 13 | Unificación **horizontal** para Estabilidad | Es una tabla traspuesta (CEDIS en columnas): los CEDIS de Centro se agregan a la derecha, alineados por indicador. |
| 14 | TD: imágenes **sin repetir** en la vista unificada | Las capturas de TD Norte y TD Centro son idénticas (mismo hash). |
| 15 | **Evaluador propio de formato condicional** | Ninguna librería de navegador lo evalúa. Se soporta lo que usa el archivo: `cellIs` y `expression` con referencias relativas, aritmética y AND/OR/NOT/ABS. Lo que no se puede evaluar simplemente no aplica. |
| 16 | Protección de **contraste** | La tabla dinámica guarda texto negro sobre relleno negro (Excel lo corrige con su PivotStyle). Si el contraste es menor a 1.8:1, se usa blanco o negro. |
| 17 | Panel de comentarios **superpuesto** a la derecha | No mueve las tablas (si las empujara, el cursor quedaría sobre otra cosa y el panel parpadearía). Abre a los 120 ms, se cierra 200 ms después de salir de la tabla **y** del panel (así se puede leer y desplazar una tabla larga), Esc lo cierra, y también abre con el foco del teclado. |
| 18 | Zoom con **Ctrl/⌘ + rueda** y CSS `zoom` | La rueda sola debe seguir desplazando la página ("scroll vertical natural"). `zoom` reacomoda el contenido, el texto queda nítido y el scroll es correcto; la barra lateral queda fuera del lienzo. Los atajos de teclado no se animan. |
| 19 | Estado con **Context + useReducer** | Suficiente para `idle → loading → ready | error`; sin dependencias extra. |
| 20 | Fuentes **autoalojadas** (Fontsource: Manrope y JetBrains Mono) | No hay peticiones a terceros al usar la app. |
| 21 | Estilo del **Analizador GAFI** | Rojo `#D32F2F`, fondo cálido `#F4F3F0`, tarjetas blancas; textos secundarios ajustados para contraste AA. |
| 22 | El Excel real **no se sube** al repositorio | `.gitignore` excluye `*.xlsx`/`*.xlsb`; las pruebas con el archivo real se omiten si no está. |

## Ajustes de diciembre 2026

| # | Decisión | Por qué |
|---|---|---|
| 23 | Barra lateral de 228 px (15 % menos) y sin control de zoom | Pedido del usuario; la barra completa cabe desde 600 px de alto, sin scroll. |
| 24 | **Tablero sin scroll** (`lib/layout/fit.ts` + `board/FitBoard.tsx`) | El usuario eligió ver todas las tablas a la vez, reducidas. Se mide cada tarjeta a su tamaño natural, se prueban todos los repartos en filas (y órdenes, con preferencia por el original) y se elige el de escala más grande. Las filas se estiran para quedar alineadas. Se escala con `transform`, que no altera las medidas. |
| 25 | Zoom con la **rueda sola** sobre el tablero (100–400 %) y arrastre para mover | Como no hay scroll, la rueda queda libre para el zoom. La barra lateral y el panel no reaccionan a la rueda. |
| 26 | Comentarios con **clic**, en **panel flotante** junto al clic (no modal) | Pedido del usuario: el cursor ya no los abre. Flotante y no modal para ver la tabla y sus comentarios a la vez sin oscurecer el tablero. Es 25 % más ancho y 25 % más bajo que el panel anterior, con letra dos pasos menor (10.5 px), para que quepa con poco o nada de scroll. Un arrastre con zoom no cuenta como clic. |
| 27 | **Estilo único de tablas** (`lib/excel/palette.ts`) | Cada color del Excel se clasifica por familia y se sustituye por un tono fijo; encabezados en azul marino unificado (`#1F4E78`), elegido por el usuario. Misma letra y tamaño (12.5 px) y cuadrícula uniforme en todas las tablas. Sustituye la decisión de mostrar los colores exactamente como vienen. |
| 28 | Logo con **anillo rojo con degradado que gira** (6 s por vuelta) y brillo rojo debajo | Igual que en el repositorio GAFI-Analisis. Sin giro si el sistema pide reducir animaciones. |
| 29 | "Por Roberto Fierro A." al centro del pie de la pantalla de carga | Mismo color, letra y tamaño que los otros dos textos del pie. |
| 30 | Reglas propias de **Ventas consolidado** (`lib/excel/rules.ts`) | Pedido del usuario, solo para esa sección: columnas Cedis y Región en gris (Cedis con letra negra), toda celda con la palabra «Total» en azul marino con letra blanca (solo esa celda, con prioridad sobre el gris) y cifras en moneda centradas. Las celdas de datos que el Excel pinta de azul también pasan a gris. |
| 31 | Borde de tabla al pasar el mouse: **3 px reales en rojo intenso** (`#E10E1A`, aclarado después: ver 37) con destello que recorre el contorno | Antes eran 2 px de un rojo claro al 22 %, que con el tablero escalado (≈ 0.6) se veían de ≈ 1.2 px. El grosor se divide entre la escala actual (`--s`) para medir siempre 3 px en pantalla. |
| 32 | Acabados: resortes (`linear()`) en barra lateral, botones, panel y zoom; brillo que cruza los botones; velo tenue en la fila bajo el cursor; borde animado al arrastrar un archivo | Todo en `transform`/`opacity`; sin movimiento si el sistema pide reducir animaciones. |

| 33 | **Botones de hoja** arriba de la vista en Ventas, Operaciones y las cuatro vistas por zona: «Todas» + un botón por hoja | Con todas las tablas a la vista, Ventas consolidado quedaba al ≈ 57 % en 1366×768. Una hoja sola llega hasta 160 % (`SINGLE_MAX_SCALE`). Por omisión se abre la primera hoja; «Todas» conserva la vista anterior. La elección se recuerda por área (al pasar de Ventas a Ventas Norte se sigue viendo la misma hoja). Flechas, Inicio y Fin recorren los botones. Es la versión oficial: la vista anterior se descartó (solo queda en el historial de git). |
| 34 | En el consolidado, **Estabilidad y TD solas se muestran como dos tarjetas** (Norte y Centro) | La tabla unida lado a lado mide el doble de ancho y quedaba al ≈ 54 %; separadas, el tablero las apila y suben a ≈ 90 %. En «Todas» siguen unidas. |
| 35 | Tablero General con letra de **14.5 px** (2 px más) y celdas compactas (3 × 4 px, interlineado 1.15) | Es tan ancho (33 columnas) que el tablero lo escala para caber; subir solo la letra bajaba la escala casi en la misma proporción. Con celdas compactas la letra en pantalla pasa de ≈ 6.1 a 7.3 px a 1440 px (≈ 5.7 → 6.8 a 1366 px). Al acomodarse, las celdas se estiran y recuperan aire. |
| 36 | Ventas consolidado: columnas centradas por métrica (`CENTERED` en `rules.ts`) | Efectividad: Región, Cedis y Efectividad. DN: Región, % Cub Cuota y % Cub Ctes (el encabezado unido trae también «Venta»/«Ctes», por eso se busca por el comienzo). Familias: Cedis. Incluye las celdas «Total». |
| 37 | Borde de tabla al pasar el mouse: rojo aclarado 15 % hacia blanco (`--ring-red: #E6323C`, destello `#FF9EA3`) | Pedido del usuario tras comparar con azul marino: menos intenso, sigue resaltando y no se funde con los encabezados. El resto de los rojos no cambia. |
