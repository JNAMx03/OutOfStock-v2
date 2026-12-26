// @vitest-environment node
// Desde cuándo no paga un cliente: último abono, o el fiado con el que empezó la deuda.

import { randomUUID as uuid } from 'node:crypto';
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { comoUsuario, crearBase } from './base';

const DUENO = '00000000-0000-4000-8000-000000000001';
let db: PGlite;
let cliente: string;

const como = (sql: string, params?: unknown[]) => comoUsuario(db, DUENO, sql, params);

/** Anota un fiado (o un abono, con cantidad negativa) hecho hace esos días */
async function mover(cantidad: number, dias: number) {
  const id = uuid();
  await como('select public.register_customer_movement($1, $2, $3, $4, null)', [id, cliente, Math.abs(cantidad), cantidad < 0 ? 'cash' : null]);
  await db.query(`update public.customer_movements set created_at = now() - make_interval(days => $2) where id = $1`, [id, dias]);
  return id;
}
const anular = (id: string) => como('select public.void_customer_movement($1, $2)', [uuid(), id]);

/** Hace cuántos días no paga; null = al día */
async function atraso() {
  const fila = (await como(`select round(extract(epoch from now() - owing_since) / 86400) as dias
    from public.customer_balances where customer_id = $1`, [cliente]))[0];
  return fila?.dias == null ? null : Number(fila.dias);
}

beforeAll(async () => { db = await crearBase(); }, 60_000);
afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('truncate auth.users, public.businesses cascade');
  await db.query('insert into auth.users values ($1)', [DUENO]);
  const negocio = Object.values((await como(`select public.create_business('Negocio', 'Dueño')`))[0] ?? {})[0];
  cliente = uuid();
  await como(`insert into public.customers (id, business_id, name) values ($1, $2, 'Carlos')`, [cliente, negocio]);
});

test('cuenta desde el primer fiado, aunque después fíe más', async () => {
  await mover(18000, 20);
  await mover(18000, 2);
  expect(await atraso()).toBe(20);
});

test('un abono vuelve a empezar la cuenta', async () => {
  await mover(36000, 30);
  await mover(-10000, 4);
  await mover(5000, 1);
  expect(await atraso()).toBe(4);
});

test('quien pagó todo está al día, y una deuda nueva empieza de cero', async () => {
  await mover(18000, 40);
  await mover(-18000, 35);
  expect(await atraso()).toBeNull();
  await mover(18000, 3);
  expect(await atraso()).toBe(3);
});

test('lo anulado no cuenta', async () => {
  const viejo = await mover(18000, 40);
  await mover(18000, 10);
  await anular(viejo);
  expect(await atraso()).toBe(10);
  await anular(await mover(-18000, 1));
  expect(await atraso()).toBe(10);
});
