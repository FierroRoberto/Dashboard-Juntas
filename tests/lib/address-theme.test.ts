import { describe, expect, it } from 'vitest';
import { a1ToRc, indexToCol, parseRange, parseSqref, rcToA1 } from '@/lib/excel/address';
import { applyTint, parseThemePalette, resolveColor } from '@/lib/excel/theme';

describe('address', () => {
  it('convierte A1 a fila/columna base 0', () => {
    expect(a1ToRc('AG38')).toEqual({ r: 37, c: 32 });
    expect(a1ToRc('$A$1')).toEqual({ r: 0, c: 0 });
    expect(rcToA1(37, 32)).toBe('AG38');
    expect(indexToCol(25)).toBe('Z');
    expect(indexToCol(26)).toBe('AA');
  });

  it('interpreta rangos y sqref con varios rangos', () => {
    expect(parseRange('B11:C12')).toEqual({ s: { r: 10, c: 1 }, e: { r: 11, c: 2 } });
    expect(parseSqref('AC14 AC15')).toHaveLength(2);
  });
});

describe('theme', () => {
  const xml = `<a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme>`;

  it('ordena la paleta como Excel (lt1, dk1, lt2, dk2, accent…)', () => {
    const p = parseThemePalette(xml);
    expect(p.slice(0, 5)).toEqual(['FFFFFF', '000000', 'EEECE1', '1F497D', '4F81BD']);
  });

  it('aplica tint como Excel', () => {
    expect(applyTint('4F81BD', 0.8)).toBe('DCE6F2');
    expect(applyTint('EEECE1', -0.1)).toBe('DDD9C3');
    expect(applyTint('4F81BD', 0)).toBe('4F81BD');
  });

  it('resuelve ARGB, tema e índice', () => {
    const p = parseThemePalette(xml);
    expect(resolveColor({ argb: 'FF1F4E78' }, p)).toBe('#1F4E78');
    expect(resolveColor({ theme: 4, tint: 0.8 }, p)).toBe('#DCE6F2');
    expect(resolveColor({ indexed: 2 }, p)).toBe('#FF0000');
    expect(resolveColor({ indexed: 64 }, p)).toBeUndefined();
  });
});

describe('readableTextColor', () => {
  it('corrige texto negro sobre relleno negro (encabezado de la tabla dinámica)', async () => {
    const { readableTextColor } = await import('@/lib/excel/theme');
    expect(readableTextColor('#000000', '#000000')).toBe('#FFFFFF');
    expect(readableTextColor('#000000', undefined)).toBe('#FFFFFF');
    expect(readableTextColor('#1F4E78', '#FFFFFF')).toBe('#FFFFFF');
    expect(readableTextColor('#64DB55', undefined)).toBeUndefined();
    expect(readableTextColor(undefined, '#0000FF')).toBe('#0000FF');
  });
});
