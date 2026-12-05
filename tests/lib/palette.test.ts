import { describe, expect, it } from 'vitest';
import { fillFamily, standardize, textFamily, TONES } from '@/lib/excel/palette';

describe('paleta única de tablas', () => {
  it('clasifica los rellenos que trae el reporte', () => {
    expect(fillFamily('#1F4E78')).toBe('header');
    expect(fillFamily('#4F81BD')).toBe('header');
    expect(fillFamily('#000000')).toBe('header');
    expect(fillFamily('#C6EFCE')).toBe('green');
    expect(fillFamily('#92D050')).toBe('green');
    expect(fillFamily('#64DB55')).toBe('green');
    expect(fillFamily('#FFEB9C')).toBe('yellow');
    expect(fillFamily('#FFFF00')).toBe('yellow');
    expect(fillFamily('#FFFF75')).toBe('yellow');
    expect(fillFamily('#F4D03F')).toBe('yellow');
    expect(fillFamily('#FCD5B5')).toBe('orange');
    expect(fillFamily('#FFC7CE')).toBe('red');
    expect(fillFamily('#FF0000')).toBe('red');
    expect(fillFamily('#D99694')).toBe('red');
    expect(fillFamily('#DCE6F2')).toBe('blue');
    expect(fillFamily('#C6D9F1')).toBe('blue');
    expect(fillFamily('#DDD9C3')).toBe('gray');
    expect(fillFamily('#E1E1E1')).toBe('gray');
    expect(fillFamily('#D9D9D9')).toBe('gray');
    expect(fillFamily('#FFFFFF')).toBe('white');
  });

  it('clasifica los colores de texto', () => {
    expect(textFamily('#0000FF')).toBe('blue');
    expect(textFamily('#006100')).toBe('green');
    expect(textFamily('#9C0006')).toBe('red');
    expect(textFamily('#3B3B3B')).toBe('ink');
    expect(textFamily('#FFFFFF')).toBe('white');
  });

  it('todos los verdes quedan en el mismo tono, con su color de texto', () => {
    const a = standardize({ fill: '#C6EFCE', color: '#006100' });
    const b = standardize({ fill: '#92D050', color: '#000000' });
    expect(a).toEqual(b);
    expect(a.fill).toBe(TONES.green.fill);
    expect(a.color).toBe(TONES.green.text);
  });

  it('todos los encabezados quedan en azul marino con texto blanco', () => {
    expect(standardize({ fill: '#4F81BD', color: '#1F497D' })).toMatchObject({ fill: TONES.header.fill, color: '#FFFFFF' });
    expect(standardize({ fill: '#000000', color: '#FFFFFF' })).toMatchObject({ fill: TONES.header.fill, color: '#FFFFFF' });
  });

  it('el relleno blanco no se pinta y el texto blanco sin fondo pasa a tinta', () => {
    expect(standardize({ fill: '#FFFFFF' }).fill).toBeUndefined();
    expect(standardize({ color: '#FFFFFF' }).color).toBe('#1D1B1E');
  });
});
