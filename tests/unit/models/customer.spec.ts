import { describe, expect, test } from 'vitest';
import { findByName, isOverdue, suggestCustomers, searchCustomers, totalOwed, type CustomerAccount } from '@/models/Customer';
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

test('atrasado: debe y lleva 15 días o más sin pagar', () => {
  const hoy = new Date(2026, 11, 30, 9);
  const desde = (dia: number) => new Date(2026, 11, dia, 22).toISOString();
  expect(isOverdue(cliente('x', 100, { owingSince: desde(15) }), hoy)).toBe(true);
  expect(isOverdue(cliente('x', 100, { owingSince: desde(16) }), hoy)).toBe(false);
  expect(isOverdue(cliente('x', 0, { owingSince: desde(1) }), hoy)).toBe(false);
  // Copia guardada en el celular antes de que existiera el dato
  expect(isOverdue(cliente('x', 100), hoy)).toBe(false);

  const atrasada = cliente('Atrasada', 1, { owingSince: '2020-01-01' });
  expect(searchCustomers([...lista, atrasada], '', true)[0]?.name).toBe('Atrasada');
  expect(searchCustomers([...lista, atrasada], '', false)[0]?.name).toBe('Beto');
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

describe('escoger cliente al vender', () => {
  const cuenta = (name: string, balance = 0, active = true) =>
    ({ id: name, name, phone: '', note: '', active, balance, lastPaymentAt: null, lastMovementAt: null });
  const lista = [cuenta('José Pérez', 5000), cuenta('Carlos casa 3'), cuenta('Carlos casa 12'), cuenta('Joselito', 0, false)];

  test('sugiere mientras se escribe, sin tildes y sin los desactivados', () => {
    expect(suggestCustomers(lista, 'jose').map((c) => c.name)).toEqual(['José Pérez']);
    expect(suggestCustomers(lista, 'carlos')).toHaveLength(2);
    expect(suggestCustomers(lista, '  ')).toEqual([]);
  });

  test('detecta que el nombre ya existe', () => {
    expect(findByName(lista, ' jose perez ')?.name).toBe('José Pérez');
    expect(findByName(lista, 'Carlos')).toBeUndefined();
    expect(findByName(lista, '')).toBeUndefined();
  });
});
