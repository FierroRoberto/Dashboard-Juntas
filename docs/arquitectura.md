# Arquitectura

## Flujo de datos

```mermaid
flowchart LR
  U[Usuario elige .xlsx / .xlsb] --> C[worker/client.ts<br/>validateFile: extensión, tamaño, firma]
  C -->|ArrayBuffer transferido| W[parse.worker.ts]
  subgraph Worker
    W --> P[pipeline.ts]
    P --> R[readers/<br/>xlsx.ts · xlsb.ts · package.ts]
    R --> M[(WorkbookModel)]
    M --> V[validate.ts + manifest.ts]
    V --> D[dashboard.ts]
    D --> B[blocks.ts] & CF[cf.ts] & T[table.ts] & UN[unify.ts]
  end
  D -->|DashboardModel + imágenes transferidas| S[state/store.tsx]
  S --> UI[Páginas (dash)/ · Sidebar · Sections · DataTable · CommentsPanel · FitBoard]
```

## Módulos y dependencias

```mermaid
graph TD
  subgraph lib/excel
    model[model.ts] 
    address[address.ts]
    theme[theme.ts]
    text[text.ts]
    format[format.ts] --> model
    pkg[readers/package.ts] --> model
    style[readers/style.ts] --> theme
    xlsx[readers/xlsx.ts] --> pkg & style & address & theme
    xlsb[readers/xlsb.ts] --> pkg & theme
    blocks[blocks.ts] --> model & text
    cf[cf.ts] --> address & model
    table[table.ts] --> blocks & format & theme & address
    manifest[manifest.ts] --> text
    validate[validate.ts] --> blocks & manifest
    unify[unify.ts] --> manifest & text
    dashboard[dashboard.ts] --> blocks & cf & table & unify & validate & manifest
    pipeline[pipeline.ts] --> xlsx & xlsb & validate & dashboard
  end
  worker[worker/parse.worker.ts] --> pipeline
  client[worker/client.ts] --> validate
  store[state/store.tsx] --> client
  pages[app/(dash)/*] --> views[components/dashboard/Views.tsx]
  views --> board[board/FitBoard.tsx] --> sections[Sections.tsx] --> datatable[table/DataTable.tsx] & hover[comments/CommentTarget.tsx]
  layout[app/(dash)/layout.tsx] --> sidebar[sidebar/Sidebar.tsx] & zoom[zoom/ZoomContext.tsx] & panel[comments/CommentsPanel.tsx]
```

## Modelos

- **`WorkbookModel`** (neutral, lo producen los lectores): hojas en orden con celdas (valor, tipo, formato, estilo, nota), combinadas, filas/columnas ocultas, anchos, imágenes y reglas de formato condicional.
- **`DashboardModel`** (lo que dibuja la interfaz): por hoja, sus tablas principales (`TableView`: filas visibles, celdas con texto formateado, estilo final, `rowSpan`/`colSpan`, notas), imágenes y comentarios; por métrica, la vista unificada Norte + Centro.

Ambos son serializables: cruzan del Worker al hilo principal con `postMessage` (las imágenes se transfieren sin copiar).

## Memoria

- El archivo vive solo en memoria; el Worker se termina tras procesar.
- Las URLs `blob:` de las imágenes se crean una vez por imagen distinta y se revocan al cargar otro archivo, reiniciar o cerrar la página.
- Cargar un segundo archivo mientras se procesa el primero descarta el resultado del primero.
