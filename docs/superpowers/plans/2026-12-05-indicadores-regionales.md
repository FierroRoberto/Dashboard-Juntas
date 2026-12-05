# Indicadores Regionales GAFI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Static Next.js app that reads the monthly "Indicadores Regionales" workbook (.xlsx or .xlsb) entirely in the browser and shows it as read-only dashboards in 7 sections.

**Architecture:** A Web Worker reads the file (ExcelJS for .xlsx, SheetJS + a BIFF12 mini-reader for .xlsb) into a format-neutral `WorkbookModel`, validates it against a typed manifest of the 17 sheets, detects blocks (main tables vs. comments table), and returns a serialisable `DashboardModel`. The React UI renders it with a faithful `DataTable`, a hover comments panel and a CSS-`zoom` canvas. No server code; `output: 'export'`.

**Tech Stack:** Next.js 16 (App Router, static export) · React 19 · TypeScript 5.x strict · ExcelJS 4.4 · SheetJS (`xlsx`; 0.20.3 from cdn.sheetjs.com in the shipped package.json) · Vitest · @fontsource (Manrope, JetBrains Mono).

**Spec:** `docs/analisis-y-plan.md` (v2) + Roberto's decisions of 5-dic-2026.

## Global Constraints

- Nothing about the workbook leaves the browser: no fetch/upload, no localStorage/IndexedDB, no analytics.
- No charts, no computed KPIs, no summaries, no filters/search/sort, no export/print, no login.
- Values shown exactly as Excel formats them (SSF); no recalculation.
- Hidden rows and hidden columns in Excel are NOT shown (e.g. column D of both Cartera sheets).
- Sheet 1 of the workbook is always the Tablero General, whatever its name.
- Other 16 sheets matched by normalised name (case, accents, `_`, double spaces, "Cubrimiento(s)", 31-char truncation).
- Comments table = row with Cedis · Problema · Plan de Accion · Tiempo Estimado (extra columns allowed). Never rendered inline. Missing/incomplete → no warning, no block, no panel.
- No "Zona" column is ever added in unified views.
- Sidebar: exactly Inicio, Ventas, Operaciones, Ventas Norte, Ventas Centro, Operaciones Norte, Operaciones Centro, in that order. Valid file → opens Inicio.
- Zoom: Ctrl/⌘ + wheel (and pinch), 50–200 %, cursor-anchored; plain wheel scrolls. Reset: click on the % indicator, Ctrl+0; Ctrl+= / Ctrl+- step.
- User-facing messages in Spanish; technical detail only to `console.error`.
- Brand: red #D32F2F, background #F4F3F0, surface #FDFCFC, ink #1F1A1C, muted #8A8E91, ok #24C35D.
- Real company workbook is never committed (tests/fixtures/*.xls* is git-ignored; real-file tests skip when absent).

## Review Focus

1. A month where a Norte/Centro table has one extra or missing row → unified table still shows every row exactly once, in order (covered in Task 5 tests with synthetic tables of unequal length).
2. A comments table with an empty "Plan de Accion" cell or vertical merges (Cubrimiento Centro B11:C12) → panel shows the merged text once, rows aligned (Task 3 test).
3. A cell whose number format SSF cannot parse → raw value shown, console warning, no crash (Task 2 test).
4. User loads a second file after a first → old blob URLs revoked, state fully replaced (Task 6 test on the store reducer + `revokeAll`).
5. A non-ZIP or renamed file (e.g. .csv renamed .xlsx) → "El archivo no es válido: el formato no es .xlsb ni .xlsx." (Task 4 test).

---

## File map

```
src/lib/excel/model.ts            WorkbookModel, SheetModel, RawCell, CellStyle, CfRule, SheetImage
src/lib/excel/address.ts          A1 <-> {r,c}, ranges
src/lib/excel/theme.ts            theme palette parse + tint → hex; indexed palette
src/lib/excel/readers/xlsx.ts     readXlsx(buf): Promise<WorkbookModel>        (ExcelJS)
src/lib/excel/readers/xlsb.ts     readXlsb(buf): Promise<WorkbookModel>        (SheetJS + images)
src/lib/excel/readers/biff12.ts   readXlsbSheetTargets(zip) → {name, path}[]  (workbook.bin)
src/lib/excel/format.ts           formatCell(cell): string
src/lib/excel/cf.ts               evaluateConditionalFormats(sheet) → Map<key, CellStyle>
src/lib/excel/blocks.ts           detectBlocks(sheet) → Block[]
src/lib/excel/table.ts            blockToTable(sheet, block, cfStyles) → TableView
src/lib/excel/manifest.ts         SHEETS (17 entries), normaliseName, matchSheets
src/lib/excel/validate.ts         validateWorkbook(wb) → {ok, matches} | AppError
src/lib/excel/unify.ts            unifyVertical, unifyHorizontal, dedupeImages
src/lib/excel/dashboard.ts        buildDashboard(wb) → DashboardModel
src/lib/errors.ts                 AppError, ErrorCode, messages
src/lib/worker/parse.worker.ts    message protocol (progress | done | error)
src/lib/worker/client.ts          parseFile(file, onProgress) → Promise<DashboardModel>
src/state/store.tsx               DashboardProvider (Context + useReducer), revokeAll
src/components/*                  Sidebar, DataTable, SheetSection, CommentsPanel, ZoomCanvas, Dropzone, Brand
src/app/*                         layout, page (upload), (dash)/layout + 7 pages
```

## Tasks

### Task 1: Scaffold + model + address/theme helpers
- [ ] Next.js app (manual, no create-next-app), `output:'export'`, `trailingSlash:true`, `basePath` from `NEXT_PUBLIC_BASE_PATH`; strict tsconfig; Vitest; .gitignore (node_modules, .next, out, tests/fixtures/*.xls*).
- [ ] Tests: `address.test.ts` (`a1ToRc('AG38')→{r:37,c:32}`, `parseRange('B11:C12')`), `theme.test.ts` (theme index 4 + tint 0.8 from the fixture palette → `#DCE6F1`-style lighter hex; tint −0.1 darkens).
- [ ] Commit.

### Task 2: Readers + number formatting
**Produces:** `readWorkbook(buf: ArrayBuffer, ext: 'xlsx'|'xlsb'): Promise<WorkbookModel>`; `formatCell(cell: RawCell): string`.
- [ ] Tests (real fixture, skip if absent): 17 sheets in order; `Tablero_General` first; `Cartera Centro` hiddenCols contains 3 (0-based D); `Cubrimiento Cuotas Norte!I4` note = "EXPO GAFI"; `TD Norte` has 3 images, none in `Validador Norte`.
- [ ] Tests (format): `{v:16.11, fmt:'0.0" %"'}→"16.1 %"`, `{v:1663341, fmt:'_-"$"* #,##0.00_-;…'}→"$1,663,341.00"` (trimmed), `{v:0.0273, fmt:'0.0%'}→"2.7%"`, date serial with `mmm-yy` → `"nov-26"`, unknown format → raw value + console.warn.
- [ ] xlsb: generate a synthetic .xlsb with SheetJS in the test, assert sheet names and values round-trip and `readXlsbSheetTargets` maps names → `xl/worksheets/sheetN.bin`.
- [ ] Commit.

### Task 3: Block detection, comments detection, conditional formats, table view
**Produces:** `detectBlocks(sheet): Block[]` where `Block = {range, kind:'main'|'comments'|'commentsInvalid'}`; `evaluateConditionalFormats(sheet)`; `blockToTable(...) : TableView` (`rows: TRow[]`, `cols: number[]` widths px, cells with `text, style, rowSpan, colSpan, note, numeric`).
- [ ] Tests on fixture: main + comments ranges per sheet equal the §1 table of the spec (e.g. `Efectividad Norte` main `A1:E10`, comments `G2:J5`; `DN Centro` main `A1:D8`, comments `F1:I4`; `Tablero_General` mains `A2:B5`, `A7:AG38`, no comments).
- [ ] Test: hidden column D of `Cartera Norte` absent from TableView; merges rendered as row/colSpan; `Cubrimiento Cuotas Centro` comments row "San Luis Potosí" Problema has rowSpan 2.
- [ ] Test CF: Tablero cell `C11` (1.115 vs meta 1) gets the green rule fill; a cell below meta*0.95 gets red.
- [ ] Commit.

### Task 4: Manifest + validation + errors
**Produces:** `SHEETS: SheetSpec[]`, `validateWorkbook(wb): ValidationResult`, `AppError {code, message, detail}`.
- [ ] Tests: fixture valid; aliases (`tablero_general`, `Tablero General`, `Cubrimientos Cuotas Norte`, `Cubrimiento de Cuotas Zona Nort`) match; removing `Cartera Norte` → message `El archivo no es válido: no se encontró la hoja 'Cartera Norte'.`; main-table anchors missing → `…la hoja 'DN Centro' no contiene la tabla principal.`; non-zip bytes → format message; >25 MB → size message; a sheet without comments table still validates.
- [ ] Commit.

### Task 5: Unification + dashboard model + worker
**Produces:** `buildDashboard(wb): DashboardModel` = `{ sheets: Record<SheetId, SheetView>, unified: Record<MetricId, UnifiedView>, fileName }`; `parseFile(file, onProgress)`.
- [ ] Tests: unified Cubrimiento has 7+1 Norte rows then 6+1 Centro rows, one header row, no "Zona"; DN header shows "% Cub Cuota" with sub-label "Venta"; Cartera unified has separator row "Sin Autoconsumo" and 3 visible columns; Estabilidad unified header row has 13 CEDIS groups (7 Norte + 6 Centro) and keeps "RH (AVANCE SEMANAL)"; TD unified has 3 images (deduped); unequal-length synthetic tables keep all rows.
- [ ] Commit.

### Task 6: UI shell, upload, store, sidebar, pages
- [ ] Store reducer tests: `idle→loading→ready`, `reset` revokes blob URLs.
- [ ] Upload page (Analizador style), sidebar (7 items, order), route guard → `/` when no data, Inicio after load.
- [ ] Commit.

### Task 7: DataTable, comments panel, zoom
- [ ] Component tests (jsdom): hovering a main table opens panel after delay with that sheet's comments; leaving table+panel closes; Esc closes; sheet without comments never opens a panel; Ctrl+wheel changes zoom, plain wheel doesn't; Ctrl+0 resets.
- [ ] Commit.

### Task 8: Quality + docs
- [ ] `tsc --noEmit`, `vitest run`, `next build` all green; manual visual check in a real browser against the workbook; accessibility pass (contrast, focus, roles).
- [ ] README (requisitos, instalación, local, build, despliegue GitHub Pages/Vercel/Netlify, estructura, limitaciones), docs/decisiones.md, docs/arquitectura.md (module graph), GitHub Actions workflow for Pages.
- [ ] Final independent review of the whole branch.
