import { describe, expect, test } from 'vitest';
import { defaultPresentations, type Product } from '@/models/Product';
import { subtotal, toLines, unitsOf, validateSale, type SaleDraft } from '@/models/Sale';

const poker: Product = {
  id: 'poker', name: 'Poker', minUnits: 0, active: true,
  presentations: defaultPresentations().map((p) => ({ ...p, id: p.name, forSale: p.name !== 'Paca', price: p.name === 'Lata' ? 3500 : 18000 })),
};
const lines = toLines([poker], { Sixpack: 2, Lata: 1, Paca: 5 });
const venta = (cambios: Partial<SaleDraft> = {}): SaleDraft => ({
  id: 'v', customerId: 'c', newCustomerName: '', method: 'cash', lines, discount: 0, paid: 0, paidMethod: 'cash', ...cambios,
});

test('arma las líneas solo con lo que se vende y se marcó', () => {
  expect(lines.map((l) => [l.presentation, l.quantity])).toEqual([['Sixpack', 2], ['Lata', 1]]);
  expect(toLines([poker], { Sixpack: 0 })).toEqual([]);
  expect(subtotal(lines)).toBe(39500);
  expect(unitsOf(lines, 'poker')).toBe(13);
});

describe('validar venta', () => {
  test('una completa está bien', () => {
    expect(validateSale(venta(), null)).toBe('');
    expect(validateSale(venta({ method: 'credit', paid: 39000 }), null)).toBe('');
    expect(validateSale(venta({ discount: 500 }), 39000)).toBe('');
  });

  test('avisa del primer problema', () => {
    expect(validateSale(venta({ lines: [] }), null)).toContain('qué se lleva');
    expect(validateSale(venta({ customerId: '' }), null)).toContain('quién compra');
    expect(validateSale(venta({ discount: 40000 }), null)).toContain('rebaja');
    expect(validateSale(venta({ method: 'credit', discount: 39500 }), null)).toContain('$0');
    expect(validateSale(venta({ method: 'credit', paid: 39500 }), null)).toContain('paga todo');
    expect(validateSale(venta(), 39000)).toContain('faltan $500');
  });
});
