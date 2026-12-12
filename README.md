# Dashboard Juntas · Indicadores Regionales GAFI Ferrelectrico

Publicado en **https://fierroroberto.github.io/Dashboard-Juntas/**

Aplicación web que convierte el Excel mensual de **Indicadores Regionales** (Zona Norte y Zona Centro) en tableros de solo lectura.

- **Todo ocurre en tu navegador.** El archivo no se sube, no se envía y no se guarda en ningún servidor; tampoco en `localStorage` ni IndexedDB. Al recargar la página hay que elegirlo de nuevo.
- Acepta **`.xlsx`** (fidelidad completa) y **`.xlsb`** (ver [Limitaciones](#limitaciones-conocidas)).
- Muestra los datos del Excel: mismos textos, formatos de número, combinadas y notas, con **un estilo único para todas las tablas** (misma letra y tamaño, encabezados en azul marino, y un solo tono de verde, amarillo, naranja, rojo, azul y gris; cada color conserva su significado). No calcula nada nuevo, no tiene gráficos, filtros ni exportación.

## Secciones

| Botón | Contenido |
|---|---|
| Inicio | Hoja "Tablero General" (siempre la **primera hoja** del archivo, se llame como se llame) |
| Ventas | Cubrimiento Cuotas, Efectividad, DN, Cartera y Familias, con **Norte y Centro en una sola tabla** por indicador |
| Operaciones | TD, Validador y Estabilidad, unidos de la misma forma |
| Ventas Norte / Ventas Centro | Las 5 hojas de ventas de cada zona, cada una por separado |
| Operaciones Norte / Operaciones Centro | Las 3 hojas de operaciones de cada zona, cada una por separado |

- **Botones de hoja:** en Ventas, Operaciones y las vistas por zona, arriba de la vista hay un botón por hoja para verla sola a tamaño completo, y «Todas» para ver la sección entera.
- **Sin scroll:** la hoja elegida (o todas) queda a la vista. Se acomodan solas en filas y se escalan para caber en la pantalla (en pantallas de 900 px o menos se apilan y la página se desplaza).
- **Comentarios:** un clic sobre una tabla principal (o Enter/Espacio, o el botón «Comentarios» de la tarjeta) abre, junto al clic, un panel flotante con la tabla de comentarios de su hoja (Cedis · Problema · Plan de Accion · Tiempo Estimado). Se cierra con Esc, con su botón, con un clic fuera o con otro clic en la misma tabla. Si una hoja no tiene esa tabla, el clic no hace nada.
- **Zoom:** la rueda del mouse sobre el tablero acerca o aleja, anclada al cursor (de 100 % a 400 %, sin Ctrl). Con zoom, se arrastra para mover la vista. El botón «Ver completo» o <kbd>Ctrl</kbd>+<kbd>0</kbd> regresan a 100 %; <kbd>Ctrl</kbd>+<kbd>=</kbd> / <kbd>Ctrl</kbd>+<kbd>−</kbd> cambian de 25 en 25 %. La rueda sobre la barra lateral no hace nada. Al cambiar de sección, el zoom vuelve a 100 %.

## Requisitos

- Node.js **20.9 o superior** (probado con Node 22) y npm.
- Un navegador actual (Chrome, Edge, Firefox 126+ o Safari 17+).

## Instalación

```bash
git clone https://github.com/FierroRoberto/Dashboard-Juntas.git
cd Dashboard-Juntas
npm install
```

> SheetJS (`xlsx`, lector de `.xlsb`) ya no se publica en el registro de npm: `package.json` lo instala desde su CDN oficial (`cdn.sheetjs.com`, versión 0.20.3, sin las vulnerabilidades de la 0.18.5 de npm). La primera instalación genera `package-lock.json`: súbelo al repositorio.

## Ejecución local

```bash
npm run dev        # http://localhost:3000
```

## Pruebas y verificación

```bash
npm run typecheck  # TypeScript estricto
npm run lint
npm test           # Vitest
npm run check      # todo lo anterior + build
```

Las pruebas con el Excel real necesitan una copia en `tests/fixtures/Indicadores_Regionales.xlsx`. Esa carpeta está en `.gitignore`: **los archivos de la empresa nunca se suben al repositorio**. Sin el archivo, esas pruebas se omiten y el resto (formatos, validación, unificación, interfaz) corre igual.

## Build para producción

```bash
npm run build      # genera la carpeta out/ (HTML, CSS y JS estáticos)
npx serve out      # para probar el build localmente
```

## Despliegue en la nube

La app es 100 % estática: cualquier hosting de archivos sirve.

**GitHub Pages (incluido):**
1. Sube el repositorio a GitHub (rama `main`).
2. En *Settings → Pages*, elige **Source: GitHub Actions**.
3. Cada `push` a `main` ejecuta `.github/workflows/deploy.yml`: verifica, compila con `NEXT_PUBLIC_BASE_PATH=/<nombre-del-repo>` y publica. La app queda en `https://fierroroberto.github.io/Dashboard-Juntas/`.

**Vercel o Netlify:** importa el repositorio; comando de build `npm run build`, carpeta de salida `out`. No hace falta `NEXT_PUBLIC_BASE_PATH` si se publica en la raíz del dominio.

No hay variables secretas, claves ni credenciales.

## Estructura del proyecto

```
src/
  app/                     Rutas (App Router): carga (/) y las 7 secciones en (dash)/
  components/
    upload/                Zona de carga, progreso y errores
    sidebar/               Barra lateral con los 7 botones y la firma
    dashboard/             Secciones (hoja individual y métrica unificada)
    table/                 DataTable: dibuja una tabla fiel al Excel
    board/                 Tablero sin scroll: acomodo en filas, escala y zoom con rueda
    comments/              Panel flotante de comentarios (se abre con clic)
    zoom/                  Estado del zoom (rueda, atajos, ancla al cursor)
  lib/
    excel/
      readers/             .xlsx (ExcelJS) y .xlsb (SheetJS + lector BIFF12); imágenes desde el ZIP
      blocks.ts            Detección de tablas y de la tabla de comentarios
      cf.ts                Evaluador de formato condicional (semáforo del Tablero)
      format.ts            Texto con formato de Excel (SSF), meses en español
      table.ts             Bloque de hoja → tabla visible (combinadas, ocultos, estilos)
      manifest.ts          Las 21 hojas (RH y Estabilidad opcionales): nombres aceptados, anclas y métricas
      validate.ts          Validación de archivo y libro (mensajes en español)
      unify.ts             Unión Norte + Centro (vertical, horizontal, imágenes)
      dashboard.ts         Modelo de presentación completo
      pipeline.ts          leer → validar → construir
    worker/                Web Worker que procesa el archivo fuera del hilo principal
    errors.ts              Códigos y mensajes de error
  state/store.tsx          Estado (Context + useReducer) y URLs de imágenes
tests/                     Pruebas unitarias, de integración y de interfaz
docs/                      Análisis del Excel, decisiones técnicas y arquitectura
```

Más detalle en [docs/arquitectura.md](docs/arquitectura.md) y [docs/decisiones.md](docs/decisiones.md).

## Validación del archivo

Antes de mostrar nada se comprueba: extensión `.xlsx`/`.xlsb`, tamaño (máx. 25 MB), que el contenido sea realmente un Excel (y no esté cifrado), las 15 hojas obligatorias por nombre (las 4 de RH y las 2 de Estabilidad son opcionales) y que cada hoja tenga su tabla principal (en TD, sus imágenes). Los mensajes dicen exactamente qué falta, por ejemplo:

- "El archivo no es válido: no se encontró la hoja 'Cartera Norte'."
- "El archivo no es válido: la hoja 'DN Centro' no contiene la tabla principal."
- "El archivo no es válido: el formato no es .xlsb ni .xlsx."

Los detalles técnicos van a la consola del navegador. La tabla de comentarios **no** es obligatoria.

## Limitaciones conocidas

- **`.xlsb`:** la librería de navegador que lo lee (SheetJS Community) no expone el formato condicional ni las fuentes del binario, y los rellenos solo en parte. Con `.xlsb` se ven los valores y formatos de número correctos, pero **sin el semáforo del Tablero** y con menos colores. Las imágenes (hojas TD) sí se leen. No se probó con un `.xlsb` real de este reporte (no había ejemplo); sí con `.xlsb` generados.
- Las hojas **TD** traen sus tablas como **capturas de Power BI** (imágenes): se ven, pero no se puede seleccionar el texto.
- La **tabla dinámica** del Tablero se muestra como quedó guardada; sus filtros y el segmentador no son interactivos. Su estilo propio (PivotStyle) no se emula; si un texto quedara sin contraste con su relleno, la app lo pasa a blanco o negro para que se lea.
- No se recalculan fórmulas: se muestra el último valor que guardó Excel.
- Las filas y columnas **ocultas** en Excel no se muestran en las tablas principales. La tabla de comentarios siempre muestra sus 4 columnas, aunque alguna quede en una columna oculta (pasa en Cartera Norte y Centro).
- Pensada para escritorio y pantallas grandes; en pantallas angostas la barra lateral pasa arriba y las tablas se desplazan horizontalmente.
