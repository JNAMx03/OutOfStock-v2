import { describe, expect, test } from 'vitest';
import {
  defaultPresentations, describeStock, describeUnits, isLow, mainPresentation, plural, profitOf,
  validateProduct, type StockedProduct,
} from '@/models/Product';

const poker = (cambios: Partial<StockedProduct> = {}): StockedProduct => ({
  id: 'p', name: 'Poker', minUnits: 24, active: true, units: 75, lastCountAt: null, averageCost: 2500,
  presentations: defaultPresentations().map((p) => (p.name === 'Sixpack' ? { ...p, price: 18000 } : p)),
  ...cambios,
});

describe('cantidades', () => {
  test.each([
    [72, '3 pacas'], [75, '3 pacas y 3 latas'], [31, '1 paca, 1 sixpack y 1 lata'], [12, '2 sixpacks'],
    [0, '0 latas'], [-8, '-1 sixpack y 2 latas'],
  ])('%i latas son "%s"', (units, texto) => {
    expect(describeUnits(units, poker().presentations)).toBe(texto);
  });

  test('las existencias se dicen en sixpacks y latas, sin pacas', () => {
    expect(describeStock(poker(), 75)).toBe('12 sixpacks y 3 latas');
    expect(describeStock(poker(), 48)).toBe('8 sixpacks');
    expect(describeStock(poker(), 0)).toBe('0 sixpacks');
    expect(describeStock(poker(), -7)).toBe('-1 sixpack y 1 lata');
    expect(mainPresentation(poker())?.price).toBe(18000);
  });

  test.each([['Paca', 'Pacas'], ['Sixpack', 'Sixpacks'], ['Six', 'Six'], ['Unidad', 'Unidades'], ['Caja', 'Cajas']])(
    'plural de %s', (uno, varios) => {
      expect(plural(uno, 1)).toBe(uno);
      expect(plural(uno, 2)).toBe(varios);
    });
});

describe('avisos', () => {
  test('poco inventario: en el mínimo o por debajo', () => {
    expect(isLow(poker({ units: 24 }))).toBe(true);
    expect(isLow(poker({ units: 25 }))).toBe(false);
    expect(isLow(poker({ units: 0, minUnits: 0 }))).toBe(false);
    expect(isLow(poker({ units: 0, active: false }))).toBe(false);
  });
});

test('ganancia por presentación', () => {
  const six = mainPresentation(poker());
  expect(six && profitOf(six, 2500)).toBe(3000);
  expect(six && profitOf(six, null)).toBeNull();
});

describe('validar producto', () => {
  test('uno completo está bien', () => expect(validateProduct(poker())).toBe(''));

  test('avisa del primer problema', () => {
    const [paca, six, lata] = poker().presentations;
    if (!paca || !six || !lata) throw new Error('faltan presentaciones');
    expect(validateProduct(poker({ name: ' ' }))).toContain('nombre');
    expect(validateProduct(poker({ presentations: [paca, six] }))).toContain('1 unidad');
    expect(validateProduct(poker({ presentations: [{ ...six, price: null }, lata] }))).toContain('precio de Sixpack');
    expect(validateProduct(poker({ presentations: [{ ...paca, units: 6 }, six, lata] }))).toContain('misma cantidad');
    expect(validateProduct(poker({ presentations: [{ ...paca, units: NaN }, six, lata] }))).toContain('cuántas unidades');
  });
});
