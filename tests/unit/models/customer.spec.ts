import { expect, test } from 'vitest';
import { searchCustomers, totalOwed, type CustomerAccount } from '@/models/Customer';
import { formatDaysAgo, formatMoney } from '@/models/format';

const cliente = (name: string, balance = 0, extra: Partial<CustomerAccount> = {}): CustomerAccount => ({
  id: name, name, phone: '', note: '', active: true, balance, lastPaymentAt: null, lastMovementAt: null, ...extra,
});
const lista = [
  cliente('Ana'), cliente('José', 5000, { phone: '300 123 4567' }), cliente('Beto', 20000),
  cliente('Inactivo', 0, { active: false }), cliente('Se fue debiendo', 100, { active: false }),
];
const nombres = (texto: string, deudores = false) => searchCustomers(lista, texto, deudores).map((c) => c.name);

test('ordena por deuda y oculta inactivos, salvo que deban', () => {
  expect(nombres('')).toEqual(['Beto', 'José', 'Se fue debiendo', 'Ana']);
  expect(nombres('', true)).toEqual(['Beto', 'José', 'Se fue debiendo']);
  expect(totalOwed(lista)).toBe(25100);
});

test('busca sin tildes y por teléfono', () => {
  expect(nombres('jose')).toEqual(['José']);
  expect(nombres('3001234')).toEqual(['José']);
  expect(nombres('zzz')).toEqual([]);
});

test('formatos', () => {
  expect(formatMoney(18000)).toBe('$18.000');
  expect(formatMoney(1500)).toBe('$1.500');
  expect(formatMoney(-2500)).toBe('-$2.500');
  const hoy = new Date(2026, 11, 24, 1);
  expect(formatDaysAgo(new Date(2026, 11, 23, 23).toISOString(), hoy)).toBe('ayer');
  expect(formatDaysAgo(new Date(2026, 11, 14).toISOString(), hoy)).toBe('hace 10 días');
});
