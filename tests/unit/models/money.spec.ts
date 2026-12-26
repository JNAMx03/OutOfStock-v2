import { expect, test } from 'vitest';
import { describeEntry } from '@/models/Money';

test('describe cada movimiento de dinero', () => {
  expect(describeEntry({ kind: 'sale', amount: 18000, detail: 'Carlos' })).toBe('Venta · Carlos');
  expect(describeEntry({ kind: 'purchase', amount: -1000, detail: '' })).toBe('Compra');
  expect(describeEntry({ kind: 'manual', amount: 1000, detail: 'Base' })).toBe('Se metió · Base');
  expect(describeEntry({ kind: 'manual', amount: -1000, detail: 'Almuerzo' })).toBe('Se sacó · Almuerzo');
});
