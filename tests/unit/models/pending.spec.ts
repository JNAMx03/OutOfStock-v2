import { expect, test } from 'vitest';
import type { CustomerAccount } from '@/models/Customer';
import {
  describePending, pendingOf, withPendingCustomers, withPendingStock, type PendingEntry, type PendingSale,
} from '@/models/Pending';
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

const anotar = (amount: number, method: 'cash' | null, soldAt = 0, error = ''): PendingEntry => ({
  id: crypto.randomUUID(), userId: 'u', businessId: 'b', customerName: 'Ana', soldAt, error,
  entry: { customerId: 'ana', amount, method, note: '' },
});

test('los abonos y fiados sin subir cambian lo que debe y desde cuándo', () => {
  const hoy = Date.UTC(2026, 11, 26);
  const conDeuda = { ...ana, owingSince: '2026-12-01T00:00:00.000Z' };
  const [abono] = withPendingCustomers([conDeuda], [anotar(2000, 'cash', hoy)]);
  expect(abono).toMatchObject({ balance: 3000, owingSince: '2026-12-26T00:00:00.000Z', lastPaymentAt: '2026-12-26T00:00:00.000Z' });
  // Fiar más no le da más plazo a quien ya debía
  expect(withPendingCustomers([conDeuda], [anotar(2000, null, hoy)])[0]).toMatchObject({ balance: 7000, owingSince: conDeuda.owingSince });
  expect(withPendingCustomers([conDeuda], [anotar(5000, 'cash', hoy)])[0]).toMatchObject({ balance: 0, owingSince: null });
});

test('un pago repetido no deja saldo a favor, y uno rechazado no baja la deuda', () => {
  expect(withPendingCustomers([ana], [anotar(5000, 'cash'), anotar(5000, 'cash')])[0]?.balance).toBe(0);
  expect(withPendingCustomers([ana], [anotar(5000, 'cash', 0, 'rechazado')])[0]?.balance).toBe(5000);
});

test('abonar a una venta fiada que tampoco ha subido', () => {
  const [, nuevo] = withPendingCustomers([ana], [
    venta('nuevo', 'credit', 1), { ...anotar(10000, 'cash'), entry: { customerId: 'nuevo', amount: 10000, method: 'cash', note: '' } },
  ]);
  expect(nuevo?.balance).toBe(8000);
});

test('describe lo que falta y lo separa por cliente', () => {
  const lista = [venta('ana', 'cash', 1), venta('ana', 'credit', 1), anotar(1, 'cash'), anotar(2, null, 0, 'rechazado')];
  expect(describePending(lista)).toBe('2 ventas, 1 abono y 1 fiado');
  expect(describePending([anotar(1, 'cash')])).toBe('1 abono');
  // La pagada de contado no va en su cuenta
  expect(pendingOf(lista, 'ana')).toEqual([lista[2], lista[1]]);
});
