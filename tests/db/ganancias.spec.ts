// @vitest-environment node
// Ganancias: lo pagado cuenta al vender; lo fiado, cuando se paga y en la parte que se paga.

import { randomUUID as uuid } from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { comoUsuario, crearBase } from './base';

const DUENO = '00000000-0000-4000-8000-000000000001';
const VENDEDOR = '00000000-0000-4000-8000-000000000002';
const AJENO = '00000000-0000-4000-8000-000000000003';
const DIA = 86_400;

let db: PGlite;
let negocio: string;
let poker: string;
let aguila: string;
let carlos: string;

const como = (usuario: string, sql: string, params?: unknown[]) => comoUsuario(db, usuario, sql, params);
const valor = async (usuario: string, sql: string, params?: unknown[]) => Object.values((await como(usuario, sql, params))[0] ?? {})[0];

/** Reporte entre hace "desde" y hace "hasta" días (por defecto, las últimas 24 horas) */
const reporte = async (desde = 1, hasta = -1, usuario = DUENO) => (await como(usuario,
  'select * from public.profit_report($1, now() - make_interval(days => $2), now() - make_interval(days => $3))', [negocio, desde, hasta]))
  .map((f) => ({ ...f, units: Number(f.units), collected: Number(f.collected), cost: Number(f.cost), no_cost: Number(f.no_cost) }) as Fila);
interface Fila { kind: string; product_id: string | null; name: string | null; units: number; collected: number; cost: number; no_cost: number }
/** [unidades, cobrado, costo, cobrado sin costo] de un producto */
const de = async (producto: string, ...r: [number?, number?]) => {
  const f = (await reporte(...r)).find((x) => x.product_id === producto);
  return f && [f.units, f.collected, f.cost, f.no_cost];
};
const tipo = async (kind: string, ...r: [number?, number?]) => (await reporte(...r)).find((x) => x.kind === kind);

interface Venta { pago?: string; cantidad?: number; rebaja?: number; abono?: number; dias?: number; items?: object[] }
const linea = (product_id: string, quantity = 1, price = 18000) => ({ product_id, presentation: 'Sixpack', units: 6, quantity, price });
const vender = async (v: Venta = {}) => {
  const id = uuid();
  await como(DUENO, 'select public.register_sale($1, $2, $3, null, $4, $5, $6, $7, $8, $9)', [id, negocio, carlos, v.pago ?? 'cash',
    JSON.stringify(v.items ?? [linea(poker, v.cantidad)]), v.rebaja ?? 0, v.abono ?? 0, v.abono ? 'cash' : null, (v.dias ?? 0) * DIA]);
  return id;
};
const mover = async (cantidad: number, medio: string | null) => {
  const id = uuid();
  await como(DUENO, 'select public.register_customer_movement($1, $2, $3, $4, null)', [id, carlos, cantidad, medio]);
  return id;
};
const comprar = (producto: string, total: number) => como(DUENO, 'select public.register_purchase($1, $2, null, $3)',
  [uuid(), negocio, JSON.stringify([{ product_id: producto, units: 48, total }])]);

beforeAll(async () => { db = await crearBase(); }, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('truncate auth.users, public.businesses cascade');
  await db.query('insert into auth.users select unnest($1::uuid[])', [[DUENO, VENDEDOR, AJENO]]);
  negocio = String(await valor(DUENO, `select public.create_business('Negocio', 'Dueño')`));
  await como(AJENO, `select public.create_business('Otro', 'Otro')`);
  const codigo = await valor(DUENO, `select code from public.create_invitation($1, '{sales.create}')`, [negocio]);
  await como(VENDEDOR, `select public.redeem_invitation($1, 'Socia')`, [codigo]);
  [poker, aguila] = [uuid(), uuid()];
  for (const [id, nombre] of [[poker, 'Poker'], [aguila, 'Águila']]) {
    await como(DUENO, `select public.save_product($1, $2, $3, 0, true, $4)`, [id, negocio, nombre, JSON.stringify([
      { id: uuid(), name: 'Lata', units: 1, price: null, for_sale: false, for_purchase: false },
      { id: uuid(), name: 'Sixpack', units: 6, price: 18000, for_sale: true, for_purchase: true },
    ])]);
  }
  // Cada sixpack de Poker cuesta 12.000. Águila todavía no tiene compras.
  await comprar(poker, 96000);
  carlos = uuid();
  await como(DUENO, `insert into public.customers (id, business_id, name) values ($1, $2, 'Carlos')`, [carlos, negocio]);
});

test('una venta pagada cuenta el día que se vende', async () => {
  await vender({ cantidad: 2 });
  await vender({ pago: 'transfer', dias: 3 });
  expect(await de(poker)).toEqual([12, 36000, 24000, 0]);
  expect(await de(poker, 4, 2)).toEqual([6, 18000, 12000, 0]);
  expect(await de(poker, 2, 1)).toBeUndefined();
});

test('un fiado cuenta cuando lo pagan, y solo la parte pagada', async () => {
  await vender({ pago: 'credit', cantidad: 2, dias: 5 });
  // Se vendió hace 5 días, pero no se ha cobrado
  expect(await de(poker, 6, 4)).toEqual([12, 0, 0, 0]);
  expect((await tipo('owed'))?.collected).toBe(36000);
  await mover(9000, 'cash');
  expect(await de(poker)).toEqual([0, 9000, 6000, 0]);
  await mover(27000, 'transfer');
  expect(await de(poker)).toEqual([0, 36000, 24000, 0]);
  expect((await tipo('owed'))?.collected).toBe(0);
});

test('el abono al fiar cuenta el día de la venta', async () => {
  await vender({ pago: 'credit', abono: 9000, dias: 3 });
  expect(await de(poker, 4, 2)).toEqual([6, 9000, 6000, 0]);
  expect(await de(poker)).toBeUndefined();
});

test('los abonos pagan primero lo más viejo', async () => {
  await comprar(aguila, 120000);   // 15.000 por sixpack
  await vender({ pago: 'credit' });
  await vender({ pago: 'credit', items: [linea(aguila)] });
  await mover(24000, 'cash');
  expect(await de(poker)).toEqual([6, 18000, 12000, 0]);
  expect(await de(aguila)).toEqual([6, 6000, 5000, 0]);
});

test('lo anulado no cuenta', async () => {
  const fiado = await vender({ pago: 'credit' });
  const venta = await vender();
  const abono = await mover(18000, 'cash');
  expect(await de(poker)).toEqual([12, 36000, 24000, 0]);
  await como(DUENO, 'select public.void_customer_movement($1, $2)', [uuid(), abono]);
  expect(await de(poker)).toEqual([12, 18000, 12000, 0]);
  await como(DUENO, 'select public.void_sale($1)', [venta]);
  await como(DUENO, 'select public.void_sale($1)', [fiado]);
  expect(await de(poker)).toBeUndefined();
});

test('la rebaja se reparte entre lo que se llevó', async () => {
  await comprar(aguila, 96000);
  await vender({ rebaja: 5400, items: [linea(poker, 2), linea(aguila)] });
  expect(await de(poker)).toEqual([12, 32400, 24000, 0]);
  expect(await de(aguila)).toEqual([6, 16200, 12000, 0]);
});

test('el costo no cambia si después sube la paca', async () => {
  await vender();
  await comprar(poker, 200000);
  expect(await de(poker)).toEqual([6, 18000, 12000, 0]);
});

test('sin costo conocido lo avisa, hasta que haya una compra', async () => {
  await vender({ items: [linea(aguila)] });
  expect(await de(aguila)).toEqual([6, 0, 0, 18000]);
  await comprar(aguila, 96000);
  expect(await de(aguila)).toEqual([6, 18000, 12000, 0]);
});

test('los fiados anotados a mano no tienen costo', async () => {
  await mover(10000, null);
  expect(await tipo('debt')).toBeUndefined();
  await mover(4000, 'cash');
  expect((await tipo('debt'))?.no_cost).toBe(4000);
});

test('lo dañado y lo consumido van aparte', async () => {
  for (const [que, latas] of [['waste', 2], ['own_use', 6]]) {
    await como(DUENO, 'select public.register_loss($1, $2, $3, $4, null)', [uuid(), poker, que, latas]);
  }
  expect(await tipo('waste')).toMatchObject({ units: 2, cost: 4000 });
  expect(await tipo('own_use')).toMatchObject({ units: 6, cost: 12000 });
  expect(await de(poker)).toBeUndefined();
});

test('hacen falta los dos permisos, y ser del negocio', async () => {
  const permisos = (lista: string) => como(DUENO, `update public.members set permissions = $1::text[] where role = 'seller'`, [lista]);
  await expect(reporte(1, -1, AJENO)).rejects.toThrow('sin_permiso');
  for (const lista of ['{sales.create}', '{reports.view}', '{costs.view}']) {
    await permisos(lista);
    await expect(reporte(1, -1, VENDEDOR)).rejects.toThrow('sin_permiso');
  }
  await permisos('{reports.view,costs.view}');
  expect(await reporte(1, -1, VENDEDOR)).toHaveLength(1);
});

test('la ganancia por día da lo mismo que el reporte de cada día', async () => {
  await vender({ cantidad: 2 });
  await vender({ dias: 1 });
  await vender({ pago: 'credit', abono: 9000 });
  const dias = `array[now() - interval '2 days', now() - interval '12 hours', now() + interval '1 day']`;
  const filas = await como(DUENO, `select profit, received from public.profit_by_day($1, ${dias})`, [negocio]);
  expect(filas.map((f) => [Number(f.profit), Number(f.received)])).toEqual([[6000, 18000], [15000, 45000]]);
});

test('la ganancia por día incluye días sin ventas y pide los mismos permisos', async () => {
  const pedir = (usuario: string, dias: string) => como(usuario, `select * from public.profit_by_day($1, ${dias})`, [negocio]);
  const uno = `array[now(), now() + interval '1 day']`;
  expect((await pedir(DUENO, uno)).map((f) => Number(f.profit))).toEqual([0]);
  await expect(pedir(VENDEDOR, uno)).rejects.toThrow('sin_permiso');
  await expect(pedir(AJENO, uno)).rejects.toThrow('sin_permiso');
  await expect(pedir(DUENO, 'array[now()]')).rejects.toThrow('datos_invalidos');
  await expect(pedir(DUENO, 'array[now(), null]')).rejects.toThrow('datos_invalidos');
});
