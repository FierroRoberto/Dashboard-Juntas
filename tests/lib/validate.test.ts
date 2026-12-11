import { describe, expect, it } from 'vitest';
import { nameMatches, SPEC_BY_ID } from '@/lib/excel/manifest';
import { validateFile, validateWorkbook } from '@/lib/excel/validate';
import type { WorkbookModel } from '@/lib/excel/model';
import { HAS_FIXTURE, loadFixture } from '../helpers/fixture';

const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);

describe('validateFile', () => {
  it('acepta .xlsx y .xlsb con firma ZIP', () => {
    expect(validateFile('Indicadores.xlsx', 1000, ZIP)).toEqual({ format: 'xlsx' });
    expect(validateFile('INDICADORES.XLSB', 1000, ZIP)).toEqual({ format: 'xlsb' });
  });

  it('rechaza otra extensión con el mensaje del prompt', () => {
    const r = validateFile('reporte.xls', 1000, ZIP);
    expect('error' in r && r.error.message).toBe('El archivo no es válido: el formato no es .xlsb ni .xlsx.');
  });

  it('rechaza un .csv renombrado a .xlsx', () => {
    const r = validateFile('reporte.xlsx', 1000, new TextEncoder().encode('Cedis,Venta'));
    expect('error' in r && r.error.code).toBe('NOT_EXCEL');
  });

  it('detecta libros cifrados con contraseña', () => {
    const r = validateFile('reporte.xlsx', 1000, new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]));
    expect('error' in r && r.error.code).toBe('ENCRYPTED');
  });

  it('rechaza archivos vacíos y de más de 25 MB', () => {
    const empty = validateFile('a.xlsx', 0, ZIP);
    expect('error' in empty && empty.error.code).toBe('EMPTY_FILE');
    const big = validateFile('a.xlsx', 26 * 1024 * 1024, ZIP);
    expect('error' in big && big.error.message).toBe('El archivo es demasiado grande (26.0 MB). El máximo es 25 MB.');
  });
});

describe('nameMatches', () => {
  it.each([
    ['tablero_general', 'tablero'],
    ['Tablero General', 'tablero'],
    ['Cubrimientos Cuotas Norte', 'cubrimientoNorte'],
    ['Cubrimiento de Cuotas Zona Nort', 'cubrimientoNorte'],
    ['Cubrimiento de Cuotas Zona Cent', 'cubrimientoCentro'],
    ['TD NORTE', 'tdNorte'],
    ['  dn   centro ', 'dnCentro'],
  ] as const)('"%s" → %s', (name, id) => {
    expect(nameMatches(name, SPEC_BY_ID[id])).toBe(true);
  });

  it('no confunde Norte con Centro', () => {
    expect(nameMatches('Cartera Centro', SPEC_BY_ID.carteraNorte)).toBe(false);
  });
});

describe.skipIf(!HAS_FIXTURE)('validateWorkbook con el archivo real', () => {
  const clone = async (): Promise<WorkbookModel> => structuredClone(await loadFixture());

  it('el archivo de ejemplo es válido (aunque el Tablero no tenga comentarios)', async () => {
    const r = validateWorkbook(await loadFixture());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.matches.tablero!.name).toBe('Tablero_General');
  });

  it('la primera hoja es el Tablero aunque se llame distinto', async () => {
    const wb = await clone();
    wb.sheets[0]!.name = 'Hoja1';
    expect(validateWorkbook(wb).ok).toBe(true);
  });

  it('falta una hoja → mensaje exacto', async () => {
    const wb = await clone();
    wb.sheets = wb.sheets.filter((s) => s.name !== 'Cartera Norte');
    const r = validateWorkbook(wb);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.map((e) => e.message)).toContain("El archivo no es válido: no se encontró la hoja 'Cartera Norte'.");
  });

  it('una hoja sin su tabla principal → mensaje exacto', async () => {
    const wb = await clone();
    const dn = wb.sheets.find((s) => s.name === 'DN Centro')!;
    for (const k of Object.keys(dn.cells)) if (dn.cells[k]!.value === 'Venta') dn.cells[k]!.value = 'Ventas X';
    const r = validateWorkbook(wb);
    expect(!r.ok && r.errors[0]!.message).toBe("El archivo no es válido: la hoja 'DN Centro' no contiene la tabla principal.");
  });

  it('si la primera hoja no es el Tablero lo explica', async () => {
    const wb = await clone();
    wb.sheets = [wb.sheets[1]!, wb.sheets[0]!, ...wb.sheets.slice(2)];
    const r = validateWorkbook(wb);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.some((e) => e.message.includes("la primera hoja ('TD Norte')"))).toBe(true);
  });

  it('TD sin imágenes → error específico', async () => {
    const wb = await clone();
    wb.sheets.find((s) => s.name === 'TD Centro')!.images = [];
    const r = validateWorkbook(wb);
    expect(!r.ok && r.errors[0]!.code).toBe('MISSING_TABLE');
  });
});
