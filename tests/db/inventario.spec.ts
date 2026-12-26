// @vitest-environment node
// Inventario, compras, fiados y segundo dueño: cuentas correctas y reglas de acceso.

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

const como = (usuario: string | null, sql: string, params?: unknown[]) => comoUsuario(db, usuario, sql, params);
const valor = async (usuario: string, sql: string, params?: unknown[]) => Object.values((await como(usuario, sql, params))[0] ?? {})[0];

const crearNegocio = async (u: string) => String(await valor(u, `select public.create_business('Negocio', 'Dueño')`));
const permisos = (lista: string[]) =>
  como(DUENO, `update public.members set permissions = $1 where role = 'seller'`, [lista]);

const PRESENTACIONES = [
  { name: 'Lata', units: 1, price: null, for_sale: false, for_purchase: false },
  { name: 'Sixpack', units: 6, price: 18000, for_sale: true, for_purchase: true },
  { name: 'Paca', units: 24, price: null, for_sale: false, for_purchase: true },
];
const guardar = async (u: string, id: string, nombre: string, lista: object[] = PRESENTACIONES, negocioId = negocio) => {
  await como(u, 'select public.save_product($1, $2, $3, 24, true, $4)',
    [id, negocioId, nombre, JSON.stringify(lista.map((p) => ({ id: uuid(), ...p })))]);
  return id;
};
const comprar = async (u: string, units: number, total: number, id = uuid(), producto = poker) => {
  await como(u, `select public.register_purchase($1, $2, 'Bavaria', $3)`,
    [id, negocio, JSON.stringify([{ product_id: producto, units, total }])]);
  return id;
};
const contar = (u: string, cantidad: number, id = uuid()) =>
  valor(u, 'select public.register_count($1, $2, $3, null)', [id, poker, cantidad]);
const perder = (u: string, tipo: string, cantidad: number, id = uuid()) =>
  como(u, 'select public.register_loss($1, $2, $3, $4, null)', [id, poker, tipo, cantidad]);
const existencias = () => valor(DUENO, 'select units from public.product_stock where product_id = $1', [poker]);
const costo = async () => Number(await valor(DUENO, 'select average from public.product_costs where product_id = $1', [poker]));

beforeAll(async () => { db = await crearBase(); }, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('truncate auth.users, public.businesses cascade');
  await db.query('insert into auth.users select unnest($1::uuid[])', [[DUENO, VENDEDOR, AJENO]]);
  negocio = await crearNegocio(DUENO);
  ajeno = await crearNegocio(AJENO);
  const codigo = await valor(DUENO, `select code from public.create_invitation($1, '{sales.create}')`, [negocio]);
  await como(VENDEDOR, `select public.redeem_invitation($1, 'Socia')`, [codigo]);
  poker = await guardar(DUENO, uuid(), 'Poker');
});

describe('productos', () => {
  test('todo el equipo los ve; otro negocio y quien no tiene sesión, no', async () => {
    expect(await como(VENDEDOR, 'select name, units from public.presentations order by units')).toEqual([
      { name: 'Lata', units: 1 }, { name: 'Sixpack', units: 6 }, { name: 'Paca', units: 24 },
    ]);
    expect(await como(AJENO, 'select * from public.products')).toEqual([]);
    for (const tabla of ['products', 'presentations', 'purchases', 'stock_movements', 'purchase_costs',
      'product_costs', 'customers', 'customer_movements', 'product_stock', 'customer_balances']) {
      await expect(como(null, `select * from public.${tabla}`)).rejects.toThrow('permission denied');
    }
  });

  test('solo se crean o editan con permiso, y nunca los de otro negocio', async () => {
    await expect(guardar(VENDEDOR, uuid(), 'Águila')).rejects.toThrow('sin_permiso');
    await permisos(['products.manage']);
    await guardar(VENDEDOR, uuid(), 'Águila');
    await expect(guardar(AJENO, poker, 'Robada', PRESENTACIONES, ajeno)).rejects.toThrow('sin_permiso');
    await expect(como(DUENO, `update public.products set name = 'x'`)).rejects.toThrow('permission denied');
  });

  test('rechaza nombres repetidos, venta sin precio y producto sin unidad', async () => {
    await expect(guardar(DUENO, uuid(), ' poker ')).rejects.toThrow('producto_repetido');
    await expect(guardar(DUENO, uuid(), 'Andina', [{ ...PRESENTACIONES[0], for_sale: true }])).rejects.toThrow('precio_si_se_vende');
    await expect(guardar(DUENO, uuid(), 'Andina', PRESENTACIONES.slice(1))).rejects.toThrow('falta_unidad');
  });

  test('cambiar las presentaciones no altera las existencias', async () => {
    await comprar(DUENO, 72, 180000);
    await guardar(DUENO, poker, 'Poker', PRESENTACIONES.slice(0, 2));
    expect(await existencias()).toBe(72);
  });
});

describe('existencias', () => {
  test('compras, daños y conteos suman y restan', async () => {
    await comprar(DUENO, 72, 180000);
    await perder(DUENO, 'waste', 2);
    await perder(DUENO, 'own_use', 6);
    expect(await existencias()).toBe(64);
    expect(await contar(DUENO, 60)).toBe(-4);
    expect(await existencias()).toBe(60);
    expect(await contar(DUENO, 60)).toBe(0); // también queda anotado
    expect(await valor(DUENO, `select count(*)::int from public.stock_movements where type = 'count'`)).toBe(2);
  });

  test('reintentar la misma operación no la duplica', async () => {
    const [compra, conteo, dano] = [uuid(), uuid(), uuid()];
    for (let i = 0; i < 2; i++) await comprar(DUENO, 24, 60000, compra);
    for (let i = 0; i < 2; i++) await perder(DUENO, 'waste', 1, dano);
    expect(await contar(DUENO, 20, conteo)).toBe(-3);
    expect(await contar(DUENO, 20, conteo)).toBe(-3);
    expect(await existencias()).toBe(20);
  });

  test('nadie las edita a mano ni borra movimientos', async () => {
    await comprar(DUENO, 24, 60000);
    await expect(como(DUENO, 'update public.stock_movements set qty = 100')).rejects.toThrow('permission denied');
    await expect(como(DUENO, 'delete from public.stock_movements')).rejects.toThrow('permission denied');
    await expect(como(DUENO, 'select private.recalcular_costo($1)', [poker])).rejects.toThrow('permission denied');
  });

  test('cada acción pide su permiso', async () => {
    await comprar(DUENO, 24, 60000);
    await expect(comprar(VENDEDOR, 24, 1)).rejects.toThrow('sin_permiso');
    await expect(contar(VENDEDOR, 0)).rejects.toThrow('sin_permiso');
    await expect(perder(VENDEDOR, 'waste', 1)).rejects.toThrow('sin_permiso');
    await expect(contar(AJENO, 0)).rejects.toThrow('sin_permiso');
    expect(await como(VENDEDOR, 'select * from public.product_stock')).toEqual([]);
    await permisos(['stock.view']);
    expect(await como(VENDEDOR, 'select units from public.product_stock')).toEqual([{ units: 24 }]);
    expect(await como(AJENO, 'select * from public.product_stock')).toEqual([]);
  });

  test.each([[0, 100], [-24, 100], [24, -1]])('rechaza una compra de %i unidades por %i', async (units, total) => {
    await expect(comprar(DUENO, units, total)).rejects.toThrow();
    expect(await como(DUENO, 'select * from public.purchases')).toEqual([]);
  });

  test('una compra no puede incluir productos de otro negocio', async () => {
    const suyo = await guardar(AJENO, uuid(), 'Club', PRESENTACIONES, ajeno);
    await expect(comprar(DUENO, 24, 100, uuid(), suyo)).rejects.toThrow('sin_permiso');
  });
});

describe('costos', () => {
  test('promedia según las cantidades que había', async () => {
    await comprar(DUENO, 24, 60000); // 2500 por lata
    await comprar(DUENO, 24, 72000); // 3000 por lata
    expect(await costo()).toBe(2750);
    await contar(DUENO, 24);
    await comprar(DUENO, 24, 78000); // 24 a 2750 y 24 a 3250
    expect(await costo()).toBe(3000);
  });

  test('el inventario inicial sin costo toma el de la primera compra', async () => {
    await contar(DUENO, 30);
    await comprar(DUENO, 24, 60000);
    expect(await costo()).toBe(2500);
  });

  test('anular una compra devuelve existencias y costo, una sola vez', async () => {
    await comprar(DUENO, 24, 60000);
    const mala = await comprar(DUENO, 240, 60000);
    for (let i = 0; i < 2; i++) await como(DUENO, 'select public.void_purchase($1)', [mala]);
    expect(await existencias()).toBe(24);
    expect(await costo()).toBe(2500);
    await expect(como(AJENO, 'select public.void_purchase($1)', [mala])).rejects.toThrow('sin_permiso');
  });

  test('anular una compra que un conteo ya corrigió no vuelve a restar', async () => {
    await comprar(DUENO, 24, 60000);
    const mala = await comprar(DUENO, 240, 60000); // eran 24
    await contar(DUENO, 48);
    await como(DUENO, 'select public.void_purchase($1)', [mala]);
    expect(await existencias()).toBe(48);
    await comprar(DUENO, 48, 144000); // 48 a 2500 y 48 a 3000
    expect(await costo()).toBe(2750);
  });

  test('sin permiso de costos no se ven, aunque pueda comprar', async () => {
    await permisos(['purchases.create', 'stock.view']);
    await comprar(VENDEDOR, 24, 60000);
    expect(await como(VENDEDOR, 'select * from public.purchase_costs')).toEqual([]);
    expect(await como(VENDEDOR, 'select * from public.product_costs')).toEqual([]);
    await permisos(['costs.view']);
    expect(await como(VENDEDOR, 'select * from public.product_costs')).toHaveLength(1);
  });
});

describe('clientes y fiados', () => {
  let cliente: string;
  const mover = async (u: string, monto: number, metodo: string | null = null, id = uuid()) => {
    await como(u, 'select public.register_customer_movement($1, $2, $3, $4, null)', [id, cliente, monto, metodo]);
    return id;
  };
  const anular = (u: string, id: string) => como(u, 'select public.void_customer_movement($1, $2)', [uuid(), id]);
  const saldo = async () => Number(await valor(DUENO, 'select balance from public.customer_balances where customer_id = $1', [cliente]));

  beforeEach(async () => {
    cliente = uuid();
    await como(DUENO, `insert into public.customers (id, business_id, name) values ($1, $2, 'Don Carlos')`, [cliente, negocio]);
  });

  test('el saldo es lo fiado menos lo abonado', async () => {
    await mover(DUENO, 36000);
    await mover(DUENO, 10000, 'cash');
    expect(await saldo()).toBe(26000);
    await expect(mover(DUENO, 26001, 'transfer')).rejects.toThrow('abono_mayor');
    await mover(DUENO, 26000, 'transfer');
    expect(await saldo()).toBe(0);
  });

  test('reintentar un abono no lo cobra dos veces', async () => {
    await mover(DUENO, 36000);
    const id = uuid();
    for (let i = 0; i < 2; i++) await mover(DUENO, 36000, 'cash', id);
    expect(await saldo()).toBe(0);
  });

  test('un abono que sube tarde queda con la hora en que se recibió', async () => {
    const abonar = (monto: number, espera: number | null) =>
      como(DUENO, `select public.register_customer_movement($1, $2, $3, 'cash', null, $4)`, [uuid(), cliente, monto, espera]);
    const hace = async () => Math.round(Number(await valor(DUENO,
      `select extract(epoch from now() - created_at) from public.customer_movements order by seq desc limit 1`)));
    await mover(DUENO, 36000);
    await abonar(1000, 7200);
    expect(await hace()).toBe(7200);
    // Ni en el futuro ni sin dato
    for (const espera of [-7200, null]) {
      await abonar(1000, espera);
      expect(await hace()).toBe(0);
    }
    // El segundo celular que cobra la misma deuda no la deja en negativo
    await abonar(33000, 3600);
    await expect(abonar(33000, 1800)).rejects.toThrow('abono_mayor');
    expect(await saldo()).toBe(0);
  });

  test('anular corrige el saldo una sola vez', async () => {
    const fiado = await mover(DUENO, 36000);
    const abono = await mover(DUENO, 10000, 'cash');
    await expect(anular(DUENO, fiado)).rejects.toThrow('fiado_con_abonos');
    for (let i = 0; i < 2; i++) await anular(DUENO, abono);
    expect(await saldo()).toBe(36000);
    expect(await valor(DUENO, 'select last_payment_at from public.customer_balances')).toBeNull();
    await anular(DUENO, fiado);
    expect(await saldo()).toBe(0);
  });

  test('pide permiso para ver, fiar y anular', async () => {
    const fiado = await mover(DUENO, 5000);
    expect(await como(VENDEDOR, 'select * from public.customer_movements')).toEqual([]);
    await expect(mover(VENDEDOR, 100)).rejects.toThrow('sin_permiso');
    await permisos(['sales.credit']);
    await mover(VENDEDOR, 100);
    await expect(anular(VENDEDOR, fiado)).rejects.toThrow('sin_permiso');
    await expect(mover(AJENO, 100)).rejects.toThrow('sin_permiso');
    expect(await como(AJENO, 'select * from public.customer_balances')).toEqual([]);
    await expect(como(DUENO, 'update public.customer_movements set amount = 1')).rejects.toThrow('permission denied');
  });

  test('nadie crea clientes en otro negocio ni los cambia de negocio', async () => {
    await expect(como(AJENO, `insert into public.customers (business_id, name) values ($1, 'x')`, [negocio])).rejects.toThrow('row-level security');
    await expect(como(DUENO, 'update public.customers set business_id = $1', [ajeno])).rejects.toThrow('permission denied');
  });
});

describe('segundo dueño', () => {
  const ficha = async (u: string) => String(await valor(DUENO, 'select id from public.members where user_id = $1', [u]));
  const rol = async (quien: string, id: string, nuevo: string) => como(quien, 'select public.set_member_role($1, $2)', [id, nuevo]);

  test('un dueño asciende a un vendedor, que pasa a poder todo', async () => {
    await expect(comprar(VENDEDOR, 24, 1)).rejects.toThrow('sin_permiso');
    await rol(DUENO, await ficha(VENDEDOR), 'owner');
    await comprar(VENDEDOR, 24, 60000);
    expect(await como(VENDEDOR, 'select * from public.product_costs')).toHaveLength(1);
  });

  test('un vendedor no se asciende solo, ni lo hace otro negocio', async () => {
    const id = await ficha(VENDEDOR);
    await expect(rol(VENDEDOR, id, 'owner')).rejects.toThrow('solo_dueno');
    await expect(rol(AJENO, id, 'owner')).rejects.toThrow('solo_dueno');
  });

  test('un vendedor desactivado no asciende', async () => {
    const id = await ficha(VENDEDOR);
    await como(DUENO, 'update public.members set active = false where id = $1', [id]);
    await expect(rol(DUENO, id, 'owner')).rejects.toThrow('miembro_inactivo');
  });

  test('solo quien creó el negocio le quita el rol a otro dueño', async () => {
    const [fundador, socia] = [await ficha(DUENO), await ficha(VENDEDOR)];
    await rol(DUENO, socia, 'owner');
    await expect(rol(VENDEDOR, fundador, 'seller')).rejects.toThrow('solo_fundador');
    await expect(rol(DUENO, fundador, 'seller')).rejects.toThrow('solo_fundador');
    await rol(DUENO, socia, 'seller');
    expect(await como(VENDEDOR, 'select role, permissions from public.members')).toEqual([{ role: 'seller', permissions: ['sales.create'] }]);
  });
});

test('los nombres del equipo se ven solo dentro del negocio', async () => {
  expect(await como(VENDEDOR, 'select display_name from public.team_names($1) order by 1', [negocio]))
    .toEqual([{ display_name: 'Dueño' }, { display_name: 'Socia' }]);
  expect(await como(AJENO, 'select * from public.team_names($1)', [negocio])).toEqual([]);
});

test('recalcular con un año de movimientos es rápido', async () => {
  await comprar(DUENO, 24, 60000);
  await db.query(`insert into public.stock_movements (business_id, store_id, product_id, type, qty, created_by)
    select $1, (select id from public.stores where business_id = $1), $2, 'own_use', -1, $3 from generate_series(1, 20000)`,
  [negocio, poker, DUENO]);
  const inicio = performance.now();
  await comprar(DUENO, 24, 60000);
  expect(await existencias()).toBe(48 - 20000);
  expect(performance.now() - inicio).toBeLessThan(3000);
});
