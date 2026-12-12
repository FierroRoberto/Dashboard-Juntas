import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readWorkbook } from '@/lib/excel/readers';
import type { WorkbookModel } from '@/lib/excel/model';

/**
 * Archivo real de ejemplo. NO se sube al repositorio (.gitignore):
 * cópialo a tests/fixtures/Indicadores_Regionales.xlsx para correr estas pruebas (y el de Noviembre
 * a tests/fixtures/Indicadores_Regionales_Noviembre.xlsx).
 */
export const FIXTURE_PATH = fileURLToPath(new URL('../fixtures/Indicadores_Regionales.xlsx', import.meta.url));
export const HAS_FIXTURE = existsSync(FIXTURE_PATH);

export function fixtureBuffer(): ArrayBuffer {
  const b = readFileSync(FIXTURE_PATH);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

let cached: Promise<WorkbookModel> | undefined;
export function loadFixture(): Promise<WorkbookModel> {
  cached ??= readWorkbook(fixtureBuffer(), 'xlsx');
  return cached;
}

/** Archivo de Noviembre: Meta oculta en el Tablero, comentarios junto a la tabla, encabezados sin color. */
export const NOV_PATH = fileURLToPath(new URL('../fixtures/Indicadores_Regionales_Noviembre.xlsx', import.meta.url));
export const HAS_NOV = existsSync(NOV_PATH);

export function novBuffer(): ArrayBuffer {
  const b = readFileSync(NOV_PATH);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

/** Noviembre con las 4 hojas de RH (RH Ventas/Operaciones Norte/Centro). */
export const RH_PATH = fileURLToPath(new URL('../fixtures/Indicadores_Regionales_Noviembre_RH.xlsx', import.meta.url));
export const HAS_RH = existsSync(RH_PATH);

export function rhBuffer(): ArrayBuffer {
  const b = readFileSync(RH_PATH);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

/** Noviembre_2: sin las hojas de Estabilidad (Norte y Centro). */
export const NOV2_PATH = fileURLToPath(new URL('../fixtures/Indicadores_Regionales_Noviembre_2.xlsx', import.meta.url));
export const HAS_NOV2 = existsSync(NOV2_PATH);

export function nov2Buffer(): ArrayBuffer {
  const b = readFileSync(NOV2_PATH);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}
