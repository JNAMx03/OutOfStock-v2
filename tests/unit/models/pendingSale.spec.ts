import { expect, test } from 'vitest';
import type { CustomerAccount } from '@/models/Customer';
import { withPendingCustomers, withPendingStock, type PendingSale } from '@/models/PendingSale';
import type { StockedProduct } from '@/models/Product';

const venta = (customerId: string, method: 'cash' | 'credit', quantity: number, paid = 0): PendingSale => ({
  id: crypto.randomUUID(), userId: 'u', businessId: 'b', customerName: 'Carlos', soldAt: 0, error: '',
  sale: {
    id: 'v', customerId, newCustomerName: '', method, discount: 0, paid, paidMethod: 'cash',
    lines: [{ productId: 'poker', productName: 'Poker', presentation: 'Sixpack', units: 6, quantity, price: 18000 }],
  },
});
const poker: StockedProduct = {
  id: 'poker', name: 'Poker', minUnits: 0, active: true, presentations: [], units: 48, lastCountAt: null, averageCost: null,
};
const ana: CustomerAccount = {
  id: 'ana', name: 'Ana', phone: '', note: '', active: true, balance: 5000, lastPaymentAt: null, lastMovementAt: null,
};

test('las existencias descuentan lo vendido sin subir', () => {
  const pendientes = [venta('ana', 'cash', 1), venta('ana', 'credit', 2)];
  expect(withPendingStock([poker], pendientes)[0]?.units).toBe(30);
  expect(poker.units).toBe(48); // no toca el original: al recalcular no se resta dos veces
});

test('los clientes suman lo fiado sin subir e incluyen a los nuevos', () => {
  const lista = withPendingCustomers([ana], [
    venta('ana', 'credit', 1, 8000), venta('ana', 'cash', 1), venta('nuevo', 'credit', 1), venta('nuevo', 'credit', 1),
  ]);
  expect(lista.map((c) => [c.name, c.balance])).toEqual([['Ana', 15000], ['Carlos', 36000]]);
  expect(ana.balance).toBe(5000);
});
