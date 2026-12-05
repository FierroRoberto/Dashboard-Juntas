# Indicadores Regionales GAFI — Análisis del Excel y plan técnico (v2)

**Archivo analizado:** `Indicadores_Regionales.xlsx` actualizado (827 KB, 5-dic-2026) · **Estado:** pendiente de tu aprobación; todavía no hay código

> Todo lo que sigue sale del archivo. Lo marcado como **[Decisión]** es una elección mía; lo marcado como **[Decidido]** lo definiste tú.

---

## 0. Cambios contra el archivo anterior y hallazgos que importan

| # | Hallazgo | Consecuencia |
|---|---|---|
| H1 | El ejemplo sigue siendo **`.xlsx`**. **[Decidido]** La app aceptará `.xlsx` y `.xlsb` | `.xlsx` se ve con fidelidad completa; `.xlsb` con fidelidad reducida (§6) |
| H2 | Los nombres de hoja ya casi coinciden con el prompt. Las excepciones son **`Tablero_General`** (con guion bajo) y **`Cubrimiento Cuotas Norte/Centro`** (sin "s"; el prompt dice "Cubrimientos") | La validación compara nombres normalizados (§5) |
| H3 | **Cada hoja de ventas trae una sola tabla (Octubre).** Ya no vienen Agosto ni Septiembre | La unión Norte + Centro es directa y no hay que suponer el periodo |
| H4 | **16 de 17 hojas tienen tabla de comentarios**; solo `Tablero_General` no la tiene. **[Decidido]** Sin tabla de comentarios: no se avisa, no se bloquea y no aparece nada al pasar el cursor | — |
| H5 | **Varias tablas de comentarios son copias.** Estas 7 hojas tienen las mismas 3 filas (México / Tampico / Todos, que vienen de DN Centro): Cubrimiento Norte, Efectividad Norte, DN Norte, Cartera Norte, Familias Norte, Estabilidad Centro y Cartera Centro. TD Centro repite los comentarios de TD Norte, y Validador Centro los de Validador Norte | Se muestran tal como vienen. Parece información de relleno en el archivo de ejemplo |
| H6 | Las hojas **TD siguen siendo 3 capturas de Power BI, idénticas** en Norte y Centro (mismo hash de archivo) | Se muestran como imagen y, en la vista unificada, una sola vez |
| H7 | **El Tablero cambió**: ya no tiene título ni las 2 tablas de resumen por zona. Ahora solo trae los filtros de la tabla dinámica, la tabla dinámica (A7:AG38) y el logo | Inicio muestra exactamente eso |
| H8 | Siguen las **707 reglas de formato condicional** del semáforo del Tablero (Indicador contra Meta, ±5 %) | Se evalúan en el navegador (§7.3) |
| H9 | Ya no hay botones-imagen "volver al Tablero", salvo uno que quedó en **Efectividad Centro** (L1, con vínculo a `#Tablero_General!A1`) | Se ignora porque es navegación del Excel, no contenido |
| H10 | **Validador Norte y Centro** ahora tienen relleno fijo de semáforo en la columna "Resultado" | Se respeta |

---

## 1. Inventario de las 17 hojas (en el orden del libro)

Unidades: **%** porcentaje · **$** monto MXN · **#** conteo · **t** texto

| # | Hoja (nombre exacto) | Tipo | Zona | Tabla(s) principal(es) | Comentarios |
|---|---|---|---|---|---|
| 1 | `Tablero_General` | Tablero general | General | Filtros A2:B5 + tabla dinámica A7:AG38 | No |
| 2 | `TD Norte` | Operaciones | Norte | 3 imágenes (no hay tabla en celdas) | A33:D36 |
| 3 | `Validador Norte` | Operaciones | Norte | A3:E9 | A13:G16 |
| 4 | `Estabilidad Norte` | Operaciones | Norte | A6:O11 (traspuesta) | A14:H16 |
| 5 | `TD Centro` | Operaciones | Centro | 3 imágenes (idénticas a TD Norte) | A33:D36 |
| 6 | `Validador Centro` | Operaciones | Centro | A2:E8 | A11:G14 |
| 7 | `Estabilidad Centro` | Operaciones | Centro | A6:M11 (traspuesta) | A13:D16 |
| 8 | `Cubrimiento Cuotas Norte` | Ventas | Norte | A2:J11 ("Octubre") | A13:D16 |
| 9 | `Efectividad Norte` | Ventas | Norte | A1:E10 ("Octubre") | G2:J5 (a la derecha) |
| 10 | `DN Norte` | Ventas | Norte | A1:C10 ("Octubre") | A12:D15 |
| 11 | `Cartera Norte` | Ventas | Norte | A1:D10 ("Octubre · Mostradores") | A12:D15 |
| 12 | `Familias Norte` | Ventas | Norte | A1:G10 ("Octubre") | A12:D15 |
| 13 | `Cubrimiento Cuotas Centro` | Ventas | Centro | A1:J8 | A10:G13 |
| 14 | `Efectividad Centro` | Ventas | Centro | A1:E8 | A10:H25 (+ columna "Asesor") |
| 15 | `DN Centro` | Ventas | Centro | A1:D8 | F1:I4 (a la derecha) |
| 16 | `Cartera Centro` | Ventas | Centro | A1:D9 ("Sin Autoconsumo") | A11:D14 |
| 17 | `Familias Centro` | Ventas | Centro | A1:G8 | I1:L4 (a la derecha) |

### Detalle por hoja

**1. `Tablero_General`**
- *Filtros (A2:B5)*: Medicion = (Varios elementos) · MERCADO = Mostrador · Tipo = (Todas) · Periodo = nov-26 (formato `mmm-yy`). Son de solo lectura.
- *Tabla dinámica "TablaDinámica2" (A7:AG38)*: B7 "Cedis". La fila 8 tiene 16 CEDIS (Torreón, Chihuahua, Monterrey, Durango, Aguascalientes, San Luis Potosí, Cd. Juárez, Querétaro, Tampico, Culiacán, TOTAL GAFI, Trn Construcción, Saltillo, Guadalajara, León, MÉXICO), cada uno combinado sobre 2 columnas. La fila 9 tiene "Indicador" y luego pares "Meta / Indicador".
- *Secciones y 22 indicadores*: **Ventas** (% Cubrimiento Cuota Mostradores, % Cubrimiento Cuota General) · **Credito** (Cartera Vencida Mostradores > a 15 días, Cartera Vencida General > a 15 días) · **Abasto** (VP Sin Existencia, VP Sin Existencia Sin 0.01) · **RH (AVANCE SEMANAL)** (% Estabilidad, % de plantilla ocupada y Bajas < 90 Días, cada uno para Almacen y Ventas) · **Operaciones** (Tiempo de Despacho, Tiempo de Despacho Local 2, % Part en Validacion Ceros) · **Flotillas** (% Disponibilidad Vehicular, Veh. En Taller / Sinestrados, % Responsabilidad de Siniestros y % Variacion de Siniestros, cada uno para Operaciones y Ventas).
- *Unidades*: % (`0%`, `0.0%`, `0.00%`); # en Bajas y Veh. en taller (General); `_(* #,##0.00_)` en algunas Metas de % Variacion.
- *Especial*: 49 celdas combinadas; 707 reglas de semáforo (verde `#C6EFCE`/`#006100`, rojo `#FFC7CE`/`#9C0006`, amarillo `#FFEB9C`/`#FFFF75`); 3,386 reglas huérfanas de la tabla dinámica (sin rango; se ignoran); logo en C1; segmentador "Periodo" (es un control, no datos).

**2 y 5. `TD Norte` / `TD Centro`**: 3 imágenes PNG: "Cumplimiento de despacho" + "por sector" (1357×632), sectores de Chihuahua (556×299) y de Monterrey (642×352). Contienen las columnas Cedis · Si · No · Total · Promedio tiempo de despacho · % de cumplimiento · Meta despacho. Comentarios: Chihuahua, Monterrey, Juarez, con textos de varias líneas.

**3 y 6. `Validador Norte` / `Validador Centro`**: CEDIS · Partidas Canceladas · Meta (combinada sobre 2 columnas: # y %) · Resultado (% con relleno fijo de semáforo). Norte: 5 CEDIS + "Total". Centro: 5 CEDIS + fila de total sin etiqueta; su A3 "Torreon" tiene el estilo de encabezado (azul y negrita), un detalle del archivo que se respeta. Comentarios con Problema combinada en B:E.

**4 y 7. `Estabilidad Norte` / `Estabilidad Centro`** (traspuestas): la fila 6 tiene los CEDIS combinados de 2 en 2 (Norte: Chihuahua, Monterrey, Durango, Cd. Juárez, Culiacán, Trn Construcción, TOTAL NORTE; Centro: Torreón, Aguascalientes, San Luis Potosí, Querétaro, Tampico, TOTAL GAFI). La fila 7 tiene "Indicador" y pares Meta / Indicador. Filas: % Estabilidad (Almacen), % de plantilla ocupada (Almacen), Bajas < 90 Días (Almacen). Norte tiene en la fila 11 notas sueltas ("15 dic 83%", "15 dic 86%", "15 dic 83%"). Centro tiene la fila de sección "RH (AVANCE SEMANAL)". Formato condicional: 7 reglas en Norte y 6 en Centro.

**8 y 13. `Cubrimiento Cuotas Norte` / `…Centro`**: encabezados idénticos: Cedis · Promedio diario 3 meses · Promedio mensual 3 meses · Venta pesos · Promedio diario de facturación · Estimado al cierre · Utilidad · Cuota · Cubrimiento cuota · % Var.
- Norte: 7 CEDIS + "Grand Total"; $ `_-"$"* #,##0.00_-` (con centavos); nota "EXPO GAFI" en I4.
- Centro: 6 CEDIS + "Centro Total"; $ `[$$-80A]#,##0` (sin centavos).
- En ambas: Utilidad y Cubrimiento con `0.0" %"` (valor 16.11 → "16.1 %"), % Var con `0" %"`, y relleno fijo verde `#64DB55` o amarillo `#F4D03F` en Cubrimiento.
- Los comentarios de Centro tienen combinadas verticales (B11:C12 y D11:E12): un mismo Problema abarca San Luis Potosí y Querétaro.

**9 y 14. `Efectividad Norte` / `…Centro`**: encabezados idénticos: Región · Cedis · Asesores Totales · Asesores Que Llegaron · Efectividad.
- Norte: escala 0–100 con `0.0" %"`; 4 notas.
- Centro: escala 0–1 con `0.0%` (el texto que se ve es equivalente); 5 notas; formato condicional en E2:E8. Sus comentarios incluyen la columna **Asesor** (15 filas).

**10 y 15. `DN Norte` / `DN Centro`**:
- Norte: CEDIS · "  % Cub Cuota" · "% Cub Ctes ".
- Centro: Región · Cedis · Venta · Ctes.
- % con `0%` y relleno de semáforo fijo en Norte; formato condicional en Centro.

**11 y 16. `Cartera Norte` / `…Centro`**:
- Norte: título "Mostradores" + columnas Zona · > 15 días · % 15 dias · **Total > 15 días**; 7 zonas + total sin etiqueta; 2 notas.
- Centro: título "**Sin Autoconsumo**" + Zona · > 15 días · % 15 dias · **columna D sin encabezado** (fórmulas auxiliares: 4,070,282.49…); 6 zonas + "Total general"; formato condicional en C3:C9.
- $ `"$"#,##0;[Red]\-"$"#,##0` y % `0.00%`.

**12 y 17. `Familias Norte` / `…Centro`**:
- Norte: CEDIS · Cobre · Familia A…D · Total CEDIS.
- Centro: (A1 vacío) · Cobre · Familias A…D · Total.
- % con `0%`; 2 notas en Norte.

---

## 2. Cómo se detecta cada tabla de comentarios [Decisión]
Se busca una fila con las 4 etiquetas en orden (Cedis, Problema, Plan de Accion, Tiempo Estimado), sin importar mayúsculas, acentos ni espacios. Se aceptan columnas extra intermedias como "Asesor". La tabla termina en la primera fila vacía. Las combinadas, incluidas las verticales de Cubrimiento Centro, se resuelven a su celda de origen. Esto funciona aunque la tabla esté debajo de la principal (la mayoría) o a su derecha (Efectividad Norte, DN Centro, Familias Centro). Si no existe o le falta una columna, la hoja simplemente no tiene panel **[Decidido]**.

## 3. Estrategia de parseo
Pipeline: **leer libro → modelo de hoja (valor, texto formateado, estilo, combinadas, notas, imágenes) → detectar bloques → clasificar con un manifiesto → modelo de dashboard.**
- **Bloques:** regiones conectadas de celdas no vacías, separadas por filas o columnas vacías. Una fila de título justo arriba ("Octubre", "Mostradores", "Sin Autoconsumo") se toma como título del bloque. Esto separa la tabla principal de la de comentarios aunque compartan filas.
- **Manifiesto tipado (`sheet-manifest.ts`):** para las 17 hojas declara id, nombre visible, nombres aceptados, tipo, zona, métrica, encabezados ancla y equivalencias de columnas para unificar. No fija rangos, así que si el próximo mes se mueve una fila, sigue funcionando.
- **Fidelidad:** el texto de cada celda se genera con el motor de formatos de SheetJS (`SSF`), igual que en Excel. Se respetan relleno, color, negrita, alineación, saltos de línea y combinadas. No se recalcula nada.
- **TD:** se extraen las imágenes del dibujo de la hoja, sin contar las que tienen vínculo interno (botones).

## 4. Unificación Norte + Centro (vistas "Ventas" y "Operaciones")
**Regla [Decisión]:** una tabla por métrica, con las filas de Norte y luego las de Centro, cada una en su orden original y con su propio formato. Las columnas se alinean por encabezado (con equivalencias declaradas). Si una hoja no tiene una columna, la celda queda vacía. **No se agrega columna "Zona".** Cada fila de total se conserva donde estaba.

| Métrica | Diferencia | Cómo se une |
|---|---|---|
| Cubrimiento Cuotas | Mismos 10 encabezados; solo cambia el formato de $ | Unión vertical directa; cada celda conserva su formato |
| Efectividad | Mismos 5 encabezados | Unión vertical directa |
| DN | Norte: CEDIS · % Cub Cuota · % Cub Ctes. Centro: Región · Cedis · Venta · Ctes | Columnas: Región · CEDIS · "% Cub Cuota / Venta" · "% Cub Ctes / Ctes". Se ven las dos etiquetas originales; ninguna se inventa |
| Cartera | Norte = **Mostradores** (con "Total > 15 días"); Centro = **Sin Autoconsumo** (con una columna sin encabezado) | Columnas: Zona · > 15 días · % 15 dias · Total > 15 días (+ la columna sin encabezado, según tu respuesta). Dentro de la tabla, una fila separadora con el título original ("Mostradores" / "Sin Autoconsumo") antes de cada grupo, porque **son medidas distintas** |
| Familias | "Familia A" ↔ "Familias A"; "Total CEDIS" ↔ "Total"; Centro sin encabezado "Cedis" | Equivalencias declaradas; el encabezado muestra la etiqueta de Norte con la de Centro debajo cuando difieren |
| TD | Imágenes idénticas | Se muestran una sola vez (se comparan por hash) |
| Validador | Mismos encabezados | Unión vertical directa |
| Estabilidad | Traspuesta | Unión **horizontal**: los CEDIS de Centro a la derecha de los de Norte, alineados por indicador. La fila "RH (AVANCE SEMANAL)" se conserva |

En las vistas unificadas, el panel de comentarios muestra los de las dos hojas de la métrica, primero los de la hoja de la fila bajo el cursor.

## 5. Validación y errores
1. Extensión `.xlsx` o `.xlsb` y tamaño máximo de 25 MB **[Decisión]**.
2. Firma ZIP (`PK`). Si no la tiene: "El archivo no es válido: el formato no es .xlsb ni .xlsx."
3. Libro legible. Si no: "No se pudo leer el archivo: parece estar dañado o protegido con contraseña."
4. Las 17 hojas, con nombre normalizado: sin mayúsculas, acentos, `_` ni espacios dobles, y tolerando "Cubrimiento/Cubrimientos" y el corte a 31 caracteres. Ejemplos: "El archivo no es válido: falta la hoja 'Tablero General'." y "… no se encontró la hoja 'Cartera Norte'."
5. Tabla principal de cada hoja, según las anclas del manifiesto; en TD, al menos 1 imagen de contenido. Ejemplo: "El archivo no es válido: la hoja 'DN Centro' no contiene la tabla principal."
6. La tabla de comentarios **no bloquea [Decidido]**; los detalles van a la consola.

`AppError` con código, mensaje en español para el usuario y detalle técnico solo en `console.error`. Si falla una sola hoja, el resto sigue funcionando.

## 6. Arquitectura
- **Next.js (App Router) + React + TypeScript estricto**, con exportación estática (`output: 'export'`). No hay servidor ni API routes. Despliegue en **GitHub Pages** (como tus otras apps) o en Vercel/Netlify; local con `npm run dev`.
- **El archivo vive solo en memoria**: no se usa `localStorage`/IndexedDB, no hay telemetría, y las imágenes `blob:` se liberan al cambiar de archivo.
- **Parser en un Web Worker** para que la interfaz no se congele.
- **Librerías**:
  - **ExcelJS** para `.xlsx` (probado con tu archivo: 0.4 s, con imágenes, formato condicional, notas, rellenos y combinadas).
  - **SheetJS 0.20.x** (desde cdn.sheetjs.com) para `.xlsb`: valores, texto formateado, combinadas y notas; no da formato condicional ni imágenes, y los rellenos solo en parte. Las imágenes del `.xlsb` se extraen aparte del ZIP.
  - `SSF` para los formatos.
  - Vitest + Testing Library + Playwright (prueba de humo).
- **Rutas**: `/` (carga) · `/inicio` · `/ventas` · `/operaciones` · `/ventas/norte` · `/ventas/centro` · `/operaciones/norte` · `/operaciones/centro`.
- **Estado**: Context + `useReducer` (`idle → loading → ready | error`), sin Redux ni Zustand.

```
src/
  app/                  # layout, páginas, rutas
  features/upload/      # carga, validación previa, estados
  features/dashboard/   # SheetDashboard, UnifiedDashboard, ZoomCanvas
  features/comments/    # CommentsPanel + useTableHover
  lib/excel/reader/     # exceljs-reader, sheetjs-reader → WorkbookModel común
  lib/excel/detect/     # bloques, comentarios, imágenes
  lib/excel/format/     # number-format (SSF), conditional-format (evaluador)
  lib/excel/unify/      # unión vertical y horizontal
  lib/excel/manifest/   # sheet-manifest.ts
  lib/excel/validate/   # validate-workbook → AppError[]
  lib/errors/           # AppError y mensajes
  lib/worker/           # parse.worker + cliente tipado
  components/ui/        # Sidebar, DataTable, SectionHeader, etc.
  styles/               # tokens de marca
tests/  docs/
```

## 7. Interfaz
### 7.1 Estilo (tomado de tus capturas del Analizador GAFI)
- **Colores**: rojo GAFI `#D32F2F` · fondo cálido `#F4F3F0` con cuadrícula tenue y brillo rosado `#F6E6E2` · superficies `#FDFCFC` · tinta `#1F1A1C` · gris secundario `#8A8E91` · verde de estado `#24C35D`.
- **Encabezado**: mosaico del logo + "**GAFI** Ferrelectrico" (GAFI en rojo) + subtítulo con punto verde, por ejemplo "Indicadores regionales · ventas y operaciones".
- **Tipografía**: sans geométrica en negrita para títulos, con la continuación en gris como en "¿Qué vamos a analizar hoy? *Sube tu Excel y listo.*"; etiquetas tipo **ANÁLISIS 80/20 · PARETO** en monoespaciada roja, en mayúsculas y con espaciado.
- **Formas**: tarjetas blancas de esquinas muy redondeadas (~20 px) con sombra suave, botones en píldora y pie con "Procesamiento local · tus archivos no salen del navegador".
- **Fuentes**: autoalojadas con `next/font`, así que no hay peticiones a Google al usar la app.
- **Tablas**: conservan los colores del Excel dentro de un contenedor con este estilo.
- No agrego modo oscuro porque no se pidió.

### 7.2 Barra lateral
Fija, con los 7 botones en el orden pedido, el logo arriba y, abajo, el archivo cargado con "Cargar otro archivo". Al cargar un archivo válido se abre **Inicio**.

### 7.3 Semáforo y formato condicional
Los rellenos fijos salen del estilo de cada celda. El formato condicional se evalúa con un intérprete pequeño que soporta lo que realmente aparece en el archivo: `cellIs` contra números o referencias relativas (`L17`, `AB14*1.05`) y `expression AND(...)`, respetando la prioridad.

### 7.4 Panel de comentarios [Decisión]
- Panel lateral derecho que **se superpone** al contenido, sin moverlo. Aparece al entrar a una tabla principal (con 120 ms de retardo), muestra el nombre de la hoja y la tabla con su formato original, y tiene scroll propio si es larga.
- Se cierra al salir de la tabla **y** del panel, con 200 ms de gracia, para que puedas desplazarte dentro de una tabla larga como la de Efectividad Centro (15 filas).
- Con teclado: Tab sobre la tabla lo abre y Esc lo cierra.

### 7.5 Notas de celda
Triángulo rojo en la esquina, como en Excel, y un globo con la nota al pasar el cursor o enfocar la celda. Las notas sueltas ("15 dic 83%") se muestran en su posición.

### 7.6 Zoom [Decisión]
- **Ctrl/⌘ + rueda** (o pellizco en el trackpad) hace zoom de 50 % a 200 %, anclado en el cursor. **La rueda sola hace scroll vertical normal.**
- Solo se escala el lienzo, no la barra lateral.
- Para restablecer: el indicador "100 %" es clicable, y también `Ctrl+0`, `Ctrl+=` y `Ctrl+-`.

## 8. Fases
| Fase | Entregable | Verificación |
|---|---|---|
| 0 | Proyecto base (Next.js, TypeScript, ESLint, Vitest, export estático, `.gitignore`) | `npm run build` OK |
| 1 | Lectores `.xlsx`/`.xlsb` en un Worker → `WorkbookModel` | Tests con tu archivo: 17 hojas y textos idénticos a Excel |
| 2 | Detección de bloques, comentarios e imágenes + manifiesto | Rangos detectados = los del §1 |
| 3 | Validación y errores | Una prueba por cada mensaje, con archivos alterados |
| 4 | UI: barra lateral, DataTable fiel, Inicio y las 4 vistas por zona | Revisión visual contra el Excel |
| 5 | Vistas unificadas | Ninguna fila perdida ni duplicada, orden conservado, sin columna Zona, TD una sola vez |
| 6 | Panel de comentarios, semáforo, zoom | Pruebas de hover y teclado; colores = Excel en celdas de muestra |
| 7 | Accesibilidad, rendimiento, revisión independiente | `tsc` sin errores, build y prueba de humo |
| 8 | README (instalación, local, build, despliegue, estructura, limitaciones), decisiones, grafo de módulos | — |

## 9. Skills por fase
| Skill | Uso |
|---|---|
| **Superpowers** | Plan de tareas, pruebas primero (parser, validación, semáforo, unión), verificar antes de declarar algo terminado, revisión de código final |
| **Matt Pocock** (tdd, codebase-design, domain-modeling) | Tipos del dominio, módulos con interfaz pequeña (el lector oculta si usa ExcelJS o SheetJS), glosario CEDIS / Meta / Indicador / DN |
| **UI UX Pro Max** | Tablas densas, contraste, estados de carga, error y vacío |
| **Taste Skills** | Dirección visual alineada con el Analizador, sin aspecto de plantilla |
| **Impeccable** | Auditoría de jerarquía, espaciado, textos y casos límite |
| **emil design eng** | Panel y zoom con movimiento breve y fluido; respeta `prefers-reduced-motion` |
| **Graphify** | Grafo de módulos para `docs/` |
| accessibility-review, ux-copy, testing-strategy | WCAG AA, mensajes en español, matriz de pruebas |

## 10. Limitaciones conocidas
- Las tablas de TD son imágenes: se ven, pero no se pueden seleccionar como texto.
- Con `.xlsb` no hay semáforo del Tablero ni formato condicional, y los rellenos son parciales. No he podido probarlo porque no tengo un `.xlsb` real de este reporte.
- No se recalculan fórmulas: se muestra el último valor que guardó Excel.
- Los filtros y el segmentador de la tabla dinámica se muestran, pero no son interactivos.

---

## Decisiones finales (5-dic-2026, durante la implementación)

- **Columnas/filas ocultas** en Excel no se muestran en las tablas principales (decisión de Roberto). Además de la columna D de Cartera Centro, también está oculta la D de **Cartera Norte** ("Total > 15 días"), así que las dos Cartera quedan con 3 columnas iguales.
- En ambas Cartera la columna oculta D contiene "**Tiempo Estimado**" de la tabla de comentarios: la tabla de comentarios conserva siempre sus 4 columnas, aunque alguna esté oculta.
- La **primera hoja** del libro es siempre el Tablero General, se llame como se llame.
- Sin tabla de comentarios: sin aviso, sin bloqueo y sin panel.
- La tabla dinámica del Tablero guarda texto negro sobre relleno negro en la fila de CEDIS (Excel lo corrige con su PivotStyle): la app aplica una protección de contraste.
