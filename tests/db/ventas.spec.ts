// @vitest-environment node
// Ventas: descuentan inventario, anotan la deuda y no se duplican.

import { randomUUID as uuid } from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { comoUsuario, crearBase } from './base';

const DUENO = '00000000-0000-4000-8000-000000000001';
const VENDEDOR = '00000000-0000-4000-8000-000000000002';
const AJENO = '00000000-0000-4000-8000-000000000003';

let db: PGlite;
let negocio: string;
let ajeno: string;
let poker: string;
let carlos: string;

const como = (usuario: string | null, sql: string, params?: unknown[]) => comoUsuario(db, usuario, sql, params);
const valor = async (usuario: string, sql: string, params?: unknown[]) => Object.values((await como(usuario, sql, params))[0] ?? {})[0];
const permisos = (lista: string[]) => como(DUENO, `update public.members set permissions = $1 where role = 'seller'`, [lista]);

interface Venta {
  id?: string; negocio?: string; cliente?: string; nombre?: string | null; pago?: string; cantidad?: number; precio?: number;
  rebaja?: number; abono?: number; medio?: string | null; hace?: number; items?: object[];
}
const vender = async (usuario: string | null, v: Venta = {}) => {
  const id = v.id ?? uuid();
  const items = v.items ?? [{ product_id: poker, presentation: 'Sixpack', units: 6, quantity: v.cantidad ?? 1, price: v.precio ?? 18000 }];
  await como(usuario, 'select public.register_sale($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)', [
    id, v.negocio ?? negocio, v.cliente ?? carlos, v.nombre ?? null, v.pago ?? 'cash', JSON.stringify(items),
    v.rebaja ?? 0, v.abono ?? 0, v.medio ?? null, v.hace ?? 0]);
  return id;
};
const anular = (usuario: string, id: string) => como(usuario, 'select public.void_sale($1)', [id]);
const contar = (n: number) => como(DUENO, 'select public.register_count($1, $2, $3, null)', [uuid(), poker, n]);
const existencias = () => valor(DUENO, 'select units from public.product_stock where product_id = $1', [poker]);
const saldo = async () => Number(await valor(DUENO, 'select balance from public.customer_balances where customer_id = $1', [carlos]) ?? 0);
const cuantas = async (usuario: string, tabla: string) => Number(await valor(usuario, `select count(*) from public.${tabla}`));

beforeAll(async () => { db = await crearBase(); }, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('truncate auth.users, public.businesses cascade');
  await db.query('insert into auth.users select unnest($1::uuid[])', [[DUENO, VENDEDOR, AJENO]]);
  negocio = String(await valor(DUENO, `select public.create_business('Negocio', 'Dueño')`));
  ajeno = String(await valor(AJENO, `select public.create_business('Otro', 'Otro')`));
  const codigo = await valor(DUENO, `select code from public.create_invitation($1, '{sales.create}')`, [negocio]);
  await como(VENDEDOR, `select public.redeem_invitation($1, 'Socia')`, [codigo]);
  poker = uuid();
  await como(DUENO, `select public.save_product($1, $2, 'Poker', 0, true, $3)`, [poker, negocio, JSON.stringify([
    { id: uuid(), name: 'Lata', units: 1, price: null, for_sale: false, for_purchase: false },
    { id: uuid(), name: 'Sixpack', units: 6, price: 18000, for_sale: true, for_purchase: true },
  ])]);
  await como(DUENO, 'select public.register_purchase($1, $2, null, $3)',
    [uuid(), negocio, JSON.stringify([{ product_id: poker, units: 48, total: 120000 }])]);
  carlos = uuid();
  await como(DUENO, `insert into public.customers (id, business_id, name) values ($1, $2, 'Carlos')`, [carlos, negocio]);
});

describe('vender', () => {
  test('descuenta las latas y guarda total y costo', async () => {
    await vender(VENDEDOR, { cantidad: 2 });
    expect(await existencias()).toBe(36);
    expect(Number(await valor(DUENO, 'select total from public.sales'))).toBe(36000);
    expect(Number(await valor(DUENO, 'select total from public.sale_costs'))).toBe(30000);
    expect(await saldo()).toBe(0);
  });

  test('crea al cliente nuevo en la misma venta', async () => {
    const nuevo = uuid();
    await vender(VENDEDOR, { cliente: nuevo, nombre: ' Señor de la moto roja ' });
    expect(await valor(VENDEDOR, 'select name from public.customers where id = $1', [nuevo])).toBe('Señor de la moto roja');
  });

  test('sin cliente no hay venta, y no queda nada a medias', async () => {
    await expect(vender(DUENO, { cliente: uuid() })).rejects.toThrow('falta_cliente');
    await expect(vender(DUENO, { cliente: uuid(), nombre: '  ' })).rejects.toThrow('falta_cliente');
    await expect(vender(DUENO, { cliente: uuid(), nombre: 'Ana', items: [
      { product_id: uuid(), presentation: 'Sixpack', units: 6, quantity: 1, price: 1 }] })).rejects.toThrow('sin_permiso');
    expect(await cuantas(DUENO, 'customers')).toBe(1);
    expect(await cuantas(DUENO, 'sales')).toBe(0);
    expect(await existencias()).toBe(48);
  });

  test('reintentar la misma venta no la duplica', async () => {
    const id = uuid();
    await vender(DUENO, { id, pago: 'credit' });
    await vender(DUENO, { id, pago: 'credit' });
    expect(await existencias()).toBe(42);
    expect(await saldo()).toBe(18000);
    expect(await cuantas(DUENO, 'sale_items')).toBe(1);
  });

  test('deja vender más de lo que la app cree que hay', async () => {
    await vender(VENDEDOR, { cantidad: 9 });
    expect(await existencias()).toBe(-6);
  });

  test('un precio viejo no bloquea la venta, pero queda a la vista', async () => {
    await vender(VENDEDOR, { precio: 17000 });
    const [fila] = await como(DUENO, 'select price, list_price from public.sale_items');
    expect([Number(fila?.price), Number(fila?.list_price)]).toEqual([17000, 18000]);
  });

  test('solo el dueño puede hacer una rebaja', async () => {
    await expect(vender(VENDEDOR, { rebaja: 1000 })).rejects.toThrow('solo_dueno');
    await vender(DUENO, { rebaja: 1000 });
    expect(Number(await valor(DUENO, 'select total from public.sales'))).toBe(17000);
    await expect(vender(DUENO, { rebaja: 18001 })).rejects.toThrow('datos_invalidos');
    await expect(vender(DUENO, { rebaja: -1 })).rejects.toThrow('datos_invalidos');
  });

  test.each([
    ['sin productos', { items: [] }], ['cantidad cero', { cantidad: 0 }], ['precio cero', { precio: 0 }],
    ['forma de pago rara', { pago: 'card' }], ['abono sin fiar', { abono: 100, medio: 'cash' }],
  ])('rechaza: %s', async (_, venta) => {
    await expect(vender(DUENO, venta)).rejects.toThrow('datos_invalidos');
  });
});

describe('fiado', () => {
  test('anota la deuda y el abono del momento', async () => {
    await vender(DUENO, { pago: 'credit', cantidad: 2, abono: 10000, medio: 'transfer' });
    expect(await saldo()).toBe(26000);
  });

  test('el abono debe ser menor que la venta y decir cómo se pagó', async () => {
    await expect(vender(DUENO, { pago: 'credit', abono: 18000, medio: 'cash' })).rejects.toThrow('datos_invalidos');
    await expect(vender(DUENO, { pago: 'credit', abono: 5000 })).rejects.toThrow('datos_invalidos');
  });

  test('necesita su permiso', async () => {
    await expect(vender(VENDEDOR, { pago: 'credit' })).rejects.toThrow('sin_permiso');
    await permisos(['sales.create', 'sales.credit']);
    await vender(VENDEDOR, { pago: 'credit' });
    expect(await saldo()).toBe(18000);
  });
});

describe('anular', () => {
  test('devuelve las latas y borra la deuda con su abono; repetir no hace nada', async () => {
    const id = await vender(DUENO, { pago: 'credit', abono: 5000, medio: 'cash' });
    await anular(DUENO, id);
    await anular(DUENO, id);
    expect(await existencias()).toBe(48);
    expect(await saldo()).toBe(0);
    expect(await cuantas(DUENO, 'customer_movements')).toBe(4);
  });

  test('si el cliente ya abonó después, primero hay que anular ese abono', async () => {
    const id = await vender(DUENO, { pago: 'credit' });
    const abono = uuid();
    await como(DUENO, `select public.register_customer_movement($1, $2, 5000, 'cash', null)`, [abono, carlos]);
    await expect(anular(DUENO, id)).rejects.toThrow('fiado_con_abonos');
    expect(await existencias()).toBe(42);
    await como(DUENO, 'select public.void_customer_movement($1, $2)', [uuid(), abono]);
    await anular(DUENO, id);
    expect(await saldo()).toBe(0);
  });

  test('el fiado de una venta no se anula suelto', async () => {
    await vender(DUENO, { pago: 'credit' });
    const deuda = await valor(DUENO, 'select id from public.customer_movements');
    await expect(como(DUENO, 'select public.void_customer_movement($1, $2)', [uuid(), deuda])).rejects.toThrow('fiado_de_venta');
  });

  test('necesita su permiso', async () => {
    const id = await vender(VENDEDOR);
    await expect(anular(VENDEDOR, id)).rejects.toThrow('sin_permiso');
    await permisos(['sales.create', 'sales.void']);
    await anular(VENDEDOR, id);
    expect(await existencias()).toBe(48);
  });
});

describe('el conteo manda', () => {
  test('anular una venta anterior a un conteo no cambia lo contado', async () => {
    const id = await vender(DUENO);
    await contar(40);
    await anular(DUENO, id);
    expect(await existencias()).toBe(40);
  });

  test('una venta sin internet que llega después de un conteo no resta dos veces', async () => {
    await contar(42);
    await vender(DUENO, { hace: 3600 });
    expect(await existencias()).toBe(42);
    await vender(DUENO);
    expect(await existencias()).toBe(36);
  });
});

describe('quién puede ver y escribir', () => {
  test('cada vendedor ve solo sus ventas; quien anula las ve todas', async () => {
    await vender(DUENO);
    await vender(VENDEDOR);
    expect([await cuantas(VENDEDOR, 'sales'), await cuantas(VENDEDOR, 'sale_items')]).toEqual([1, 1]);
    expect(await cuantas(VENDEDOR, 'sale_costs')).toBe(0);
    expect(await cuantas(DUENO, 'sales')).toBe(2);
    await permisos(['sales.create', 'sales.void']);
    expect(await cuantas(VENDEDOR, 'sales')).toBe(2);
  });

  test('quien vende busca clientes, pero no ve lo que deben', async () => {
    await vender(DUENO, { pago: 'credit' });
    expect(await cuantas(VENDEDOR, 'customers')).toBe(1);
    expect(await cuantas(VENDEDOR, 'customer_balances')).toBe(0);
    await permisos(['stock.view']);
    expect(await cuantas(VENDEDOR, 'customers')).toBe(0);
    await expect(vender(VENDEDOR)).rejects.toThrow('sin_permiso');
  });

  test('otro negocio no ve ni toca nada', async () => {
    const id = await vender(DUENO);
    expect(await cuantas(AJENO, 'sales')).toBe(0);
    await expect(anular(AJENO, id)).rejects.toThrow('sin_permiso');
    await expect(vender(AJENO)).rejects.toThrow('sin_permiso');
    await expect(vender(AJENO, { negocio: ajeno })).rejects.toThrow('sin_permiso'); // cliente ajeno
    await expect(vender(AJENO, { negocio: ajeno, cliente: uuid(), nombre: 'X' })).rejects.toThrow('sin_permiso'); // producto ajeno
    await expect(vender(AJENO, { id, negocio: ajeno, cliente: uuid(), nombre: 'X' })).rejects.toThrow('sin_permiso'); // id repetido
  });

  test('nadie escribe directo en las tablas ni vende sin sesión', async () => {
    const id = await vender(DUENO);
    for (const sql of ['update public.sales set total = 1', 'delete from public.sales', 'update public.sale_items set price = 1',
      `insert into public.sale_costs values ('${id}', '${negocio}', 1)`]) {
      await expect(como(DUENO, sql)).rejects.toThrow('permission denied');
    }
    await expect(vender(null)).rejects.toThrow('permission denied');
  });
});
