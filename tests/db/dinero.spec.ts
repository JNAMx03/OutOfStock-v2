// @vitest-environment node
// Dinero: el saldo sale de ventas, abonos y compras, más lo que se mete o se saca.

import { randomUUID as uuid } from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { comoUsuario, crearBase } from './base';

const DUENO = '00000000-0000-4000-8000-000000000001';
const VENDEDOR = '00000000-0000-4000-8000-000000000002';
const AJENO = '00000000-0000-4000-8000-000000000003';

let db: PGlite;
let negocio: string;
let poker: string;
let carlos: string;

const como = (usuario: string | null, sql: string, params?: unknown[]) => comoUsuario(db, usuario, sql, params);
const valor = async (usuario: string, sql: string, params?: unknown[]) => Object.values((await como(usuario, sql, params))[0] ?? {})[0];
const saldo = async (usuario = DUENO) => {
  const fila = (await como(usuario, 'select * from public.money_balance($1)', [negocio]))[0];
  return [Number(fila?.cash), Number(fila?.transfer)];
};
const movimientos = (usuario = DUENO) => como(usuario, 'select * from public.money_entries($1)', [negocio]);
const vender = async (pago: string, abono = 0, medio: string | null = null) => {
  const id = uuid();
  await como(DUENO, 'select public.register_sale($1, $2, $3, null, $4, $5, 0, $6, $7)', [id, negocio, carlos, pago,
    JSON.stringify([{ product_id: poker, presentation: 'Sixpack', units: 6, quantity: 1, price: 18000 }]), abono, medio]);
  return id;
};
const mover = async (cantidad: number | null, medio: string | null = 'cash', nota = 'Base', usuario: string | null = DUENO, id = uuid()) => {
  await como(usuario, 'select public.register_money($1, $2, $3, $4, $5)', [id, negocio, cantidad, medio, nota]);
  return id;
};
const comprar = async (total: number) => {
  const id = uuid();
  await como(DUENO, `select public.register_purchase($1, $2, 'Bavaria', $3)`,
    [id, negocio, JSON.stringify([{ product_id: poker, units: 24, total }, { product_id: poker, units: 6, total: 1000 }])]);
  return id;
};

beforeAll(async () => { db = await crearBase(); }, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('truncate auth.users, public.businesses cascade');
  await db.query('insert into auth.users select unnest($1::uuid[])', [[DUENO, VENDEDOR, AJENO]]);
  negocio = String(await valor(DUENO, `select public.create_business('Negocio', 'Dueño')`));
  await como(AJENO, `select public.create_business('Otro', 'Otro')`);
  const codigo = await valor(DUENO, `select code from public.create_invitation($1, '{sales.create,cash.manage}')`, [negocio]);
  await como(VENDEDOR, `select public.redeem_invitation($1, 'Socia')`, [codigo]);
  poker = uuid();
  await como(DUENO, `select public.save_product($1, $2, 'Poker', 0, true, $3)`, [poker, negocio, JSON.stringify([
    { id: uuid(), name: 'Lata', units: 1, price: null, for_sale: false, for_purchase: false },
    { id: uuid(), name: 'Sixpack', units: 6, price: 18000, for_sale: true, for_purchase: true },
  ])]);
  carlos = uuid();
  await como(DUENO, `insert into public.customers (id, business_id, name) values ($1, $2, 'Carlos')`, [carlos, negocio]);
});

test('empieza en cero', async () => {
  expect(await saldo()).toEqual([0, 0]);
  expect(await movimientos()).toEqual([]);
});

test('suman las ventas pagadas, no los fiados', async () => {
  await vender('cash');
  await vender('transfer');
  await vender('credit');
  expect(await saldo()).toEqual([18000, 18000]);
});

test('suman los abonos, también el que se da al fiar', async () => {
  await vender('credit', 5000, 'transfer');
  await como(DUENO, `select public.register_customer_movement($1, $2, 3000, 'cash', null)`, [uuid(), carlos]);
  expect(await saldo()).toEqual([3000, 5000]);
  expect((await movimientos()).map((m) => [m.kind, m.detail])).toEqual([['payment', 'Carlos'], ['payment', 'Carlos']]);
});

test('las compras restan del efectivo, y pueden dejarlo en negativo', async () => {
  await vender('cash');
  await comprar(60000);
  expect(await saldo()).toEqual([-43000, 0]);
  // Dos líneas de la misma compra son un solo movimiento
  const compras = (await movimientos()).filter((m) => m.kind === 'purchase');
  expect(compras.map((m) => [Number(m.amount), m.detail])).toEqual([[-61000, 'Bavaria']]);
});

test('lo anulado deja de contar', async () => {
  const venta = await vender('cash');
  const fiado = await vender('credit', 5000, 'cash');
  const compra = await comprar(10000);
  const abono = uuid();
  await como(DUENO, `select public.register_customer_movement($1, $2, 2000, 'transfer', null)`, [abono, carlos]);
  const plata = await mover(50000);
  expect(await saldo()).toEqual([62000, 2000]);
  await como(DUENO, 'select public.void_customer_movement($1, $2)', [uuid(), abono]);
  await como(DUENO, 'select public.void_sale($1)', [venta]);
  await como(DUENO, 'select public.void_sale($1)', [fiado]);
  await como(DUENO, 'select public.void_purchase($1)', [compra]);
  await como(DUENO, 'select public.void_money($1)', [plata]);
  await como(DUENO, 'select public.void_money($1)', [plata]);
  expect(await saldo()).toEqual([0, 0]);
  expect(await movimientos()).toEqual([]);
});

test('meter y sacar plata, sin duplicar al reintentar', async () => {
  const id = await mover(50000);
  await mover(50000, 'cash', 'Base', DUENO, id);
  await mover(-20000, 'cash', ' Almuerzo ');
  await mover(10000, 'transfer');
  expect(await saldo()).toEqual([30000, 10000]);
  expect((await movimientos()).map((m) => m.detail)).toContain('Almuerzo');
});

test('pide cantidad, medio y motivo', async () => {
  await expect(mover(0)).rejects.toThrow('datos_invalidos');
  await expect(mover(null)).rejects.toThrow('datos_invalidos');
  await expect(mover(100, 'credit')).rejects.toThrow('datos_invalidos');
  await expect(mover(100, null)).rejects.toThrow('datos_invalidos');
  await expect(mover(100, 'cash', '  ')).rejects.toThrow('datos_invalidos');
});

test('solo entra quien tiene permiso, y solo a su negocio', async () => {
  const id = await mover(50000);
  for (const usuario of [VENDEDOR, AJENO]) {
    await expect(saldo(usuario)).rejects.toThrow('sin_permiso');
    await expect(movimientos(usuario)).rejects.toThrow('sin_permiso');
    await expect(mover(100, 'cash', 'x', usuario)).rejects.toThrow('sin_permiso');
    await expect(como(usuario, 'select public.void_money($1)', [id])).rejects.toThrow('sin_permiso');
  }
  await expect(saldo(null as unknown as string)).rejects.toThrow('permission denied');
  // Ni el dueño toca la tabla o la vista directamente
  await expect(como(DUENO, 'select * from public.money_movements')).rejects.toThrow('permission denied');
  await expect(como(DUENO, 'select * from private.dinero')).rejects.toThrow('permission denied');

  await como(DUENO, `update public.members set permissions = '{reports.view}' where role = 'seller'`);
  await comprar(10000);
  // El saldo es completo aunque no pueda ver los costos
  expect(await saldo(VENDEDOR)).toEqual([39000, 0]);
});
