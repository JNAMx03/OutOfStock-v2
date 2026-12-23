// @vitest-environment node
// Prueba las migraciones reales en un Postgres en memoria (PGlite):
// intenta saltarse las reglas de acceso y comprueba que la base no lo permita.

import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_PERMISSIONS, PERMISSIONS } from '../../src/models/Permission';

const DUENO = '00000000-0000-4000-8000-000000000001';
const VENDEDOR = '00000000-0000-4000-8000-000000000002';
const AJENO = '00000000-0000-4000-8000-000000000003';
const NUEVO = '00000000-0000-4000-8000-000000000004';

let db: PGlite;
let negocio: string;

type Fila = Record<string, unknown>;

/** Ejecuta SQL como lo haría la app con la sesión de ese usuario (null = sin sesión). */
async function como(usuario: string | null, sql: string, params: unknown[] = []): Promise<Fila[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [usuario ?? '']);
    await tx.exec(`set local role ${usuario ? 'authenticated' : 'anon'}`);
    return (await tx.query<Fila>(sql, params)).rows;
  });
}

const crearNegocio = async (usuario: string, nombre: string) =>
  String((await como(usuario, `select public.create_business($1, 'Dueño') as id`, [nombre]))[0]?.id);

const invitar = async (permisos: string[]) =>
  String((await como(DUENO, `select code from public.create_invitation($1, $2)`, [negocio, permisos]))[0]?.code);

const entrar = (usuario: string, codigo: string) =>
  como(usuario, `select public.redeem_invitation($1, 'Vendedor')`, [codigo]);

const puede = async (usuario: string, permiso: string) =>
  (await como(usuario, `select private.tiene_permiso($1, $2) as ok`, [negocio, permiso]))[0]?.ok;

beforeAll(async () => {
  db = new PGlite();
  // Lo mínimo que Supabase ya trae y las migraciones necesitan
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
  `);
  const carpeta = new URL('../../supabase/migrations/', import.meta.url);
  for (const archivo of readdirSync(carpeta).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(archivo, carpeta), 'utf8'));
  }
}, 60_000);

afterAll(() => db.close());

beforeEach(async () => {
  await db.exec('truncate auth.users, public.businesses cascade');
  await db.query('insert into auth.users select unnest($1::uuid[])', [[DUENO, VENDEDOR, AJENO, NUEVO]]);
  negocio = await crearNegocio(DUENO, 'Mi negocio');
  await crearNegocio(AJENO, 'Otro negocio');
  await entrar(VENDEDOR, await invitar(['sales.create', 'stock.view']));
});

describe('registro del dueño', () => {
  test('crea el negocio, una tienda y al dueño', async () => {
    expect(await como(DUENO, 'select name from public.businesses')).toEqual([{ name: 'Mi negocio' }]);
    expect(await como(DUENO, 'select name from public.stores')).toEqual([{ name: 'Principal' }]);
    expect(await como(DUENO, 'select role from public.members where user_id = $1', [DUENO])).toEqual([{ role: 'owner' }]);
  });

  test('no crea un segundo negocio ni uno sin nombre', async () => {
    await expect(crearNegocio(DUENO, 'Repetido')).rejects.toThrow('ya_tiene_negocio');
    await expect(crearNegocio(NUEVO, '   ')).rejects.toThrow('check constraint');
  });
});

describe('separación entre negocios', () => {
  test('sin sesión no se lee ni se ejecuta nada', async () => {
    for (const tabla of ['businesses', 'stores', 'members', 'invitations']) {
      await expect(como(null, `select * from public.${tabla}`)).rejects.toThrow('permission denied');
    }
    await expect(como(null, `select public.create_business('x', 'x')`)).rejects.toThrow('permission denied');
  });

  test('otro dueño no ve ni cambia este negocio', async () => {
    expect(await como(AJENO, 'select name from public.businesses')).toEqual([{ name: 'Otro negocio' }]);
    expect(await como(AJENO, 'select * from public.members where business_id = $1', [negocio])).toEqual([]);
    expect(await como(AJENO, `update public.businesses set name = 'Robado' where id = $1 returning id`, [negocio])).toEqual([]);
    expect(await como(AJENO, `update public.members set active = false where business_id = $1 returning id`, [negocio])).toEqual([]);
    await expect(como(AJENO, `select public.create_invitation($1, '{}')`, [negocio])).rejects.toThrow('solo_dueno');
  });
});

describe('permisos del vendedor', () => {
  test('el dueño puede todo; el vendedor, solo lo que le dieron', async () => {
    expect(await puede(DUENO, 'reports.view')).toBe(true);
    expect(await puede(VENDEDOR, 'sales.create')).toBe(true);
    expect(await puede(VENDEDOR, 'costs.view')).toBe(false);
    expect(await puede(AJENO, 'sales.create')).toBe(false);
  });

  test('el dueño añade y quita permisos, con efecto inmediato', async () => {
    await como(DUENO, `update public.members set permissions = '{costs.view}' where user_id = $1`, [VENDEDOR]);
    expect(await puede(VENDEDOR, 'costs.view')).toBe(true);
    expect(await puede(VENDEDOR, 'sales.create')).toBe(false);
  });

  test('la app y la base conocen los mismos permisos', async () => {
    const { rows } = await db.query<{ def: string }>(`select prosrc as def from pg_proc where proname = 'permisos_validos'`);
    const enBase = [...(rows[0]?.def ?? '').matchAll(/'([a-z]+\.[a-z]+)'/g)].map((m) => m[1]);
    expect(enBase.sort()).toEqual(Object.keys(PERMISSIONS).sort());
  });

  test('la función del servidor agrega vendedores con los permisos iniciales de la app', async () => {
    await db.transaction(async (tx) => {
      await tx.exec('set local role service_role');
      await tx.query(`insert into public.members (business_id, user_id, role, display_name) values ($1, $2, 'seller', 'Nuevo')`, [negocio, NUEVO]);
    });
    expect(await como(NUEVO, 'select permissions from public.members')).toEqual([{ permissions: DEFAULT_PERMISSIONS }]);
  });

  test('rechaza permisos que no existen', async () => {
    await expect(como(DUENO, `update public.members set permissions = '{todo}' where user_id = $1`, [VENDEDOR])).rejects.toThrow('check constraint');
  });

  test('el vendedor no se da permisos, no se asciende y no se agrega a otro negocio', async () => {
    expect(await como(VENDEDOR, `update public.members set permissions = '{costs.view}' returning id`)).toEqual([]);
    await expect(como(VENDEDOR, `update public.members set role = 'owner'`)).rejects.toThrow('permission denied');
    await expect(
      como(VENDEDOR, `insert into public.members (business_id, user_id, role, display_name) values ($1, $2, 'owner', 'x')`, [negocio, VENDEDOR]),
    ).rejects.toThrow('permission denied');
  });

  test('el vendedor solo ve su ficha y no ve invitaciones', async () => {
    await invitar([]);
    expect(await como(VENDEDOR, 'select user_id from public.members')).toEqual([{ user_id: VENDEDOR }]);
    expect(await como(VENDEDOR, 'select * from public.invitations')).toEqual([]);
    await expect(como(VENDEDOR, `select public.create_invitation($1, '{}')`, [negocio])).rejects.toThrow('solo_dueno');
  });

  test('al desactivarlo pierde el acceso, pero ve su ficha', async () => {
    await como(DUENO, 'update public.members set active = false where user_id = $1', [VENDEDOR]);
    expect(await puede(VENDEDOR, 'sales.create')).toBe(false);
    expect(await como(VENDEDOR, 'select * from public.businesses')).toEqual([]);
    expect(await como(VENDEDOR, 'select active from public.members')).toEqual([{ active: false }]);
  });

  test('el dueño no puede desactivarse por error', async () => {
    expect(await como(DUENO, 'update public.members set active = false where user_id = $1 returning id', [DUENO])).toEqual([]);
  });
});

describe('códigos de invitación', () => {
  test('sirve una sola vez, sin importar minúsculas o espacios', async () => {
    const codigo = await invitar(['sales.create']);
    expect(codigo).toMatch(/^[0-9A-F]{10}$/);
    await entrar(NUEVO, ` ${codigo.toLowerCase()} `);
    expect(await puede(NUEVO, 'sales.create')).toBe(true);

    await como(DUENO, 'update public.members set active = false where user_id = $1', [NUEVO]);
    await expect(entrar(NUEVO, codigo)).rejects.toThrow('codigo_invalido');
  });

  test('rechaza códigos vencidos, cancelados o inventados', async () => {
    const vencido = await invitar([]);
    await db.query(`update public.invitations set expires_at = now() - interval '1 minute' where code = $1`, [vencido]);
    const cancelado = await invitar([]);
    await como(DUENO, 'delete from public.invitations where code = $1', [cancelado]);
    for (const codigo of [vencido, cancelado, 'ABCDEF1234']) {
      await expect(entrar(NUEVO, codigo)).rejects.toThrow('codigo_invalido');
    }
  });

  test('un vendedor desactivado puede volver con un código nuevo', async () => {
    await como(DUENO, 'update public.members set active = false where user_id = $1', [VENDEDOR]);
    await entrar(VENDEDOR, await invitar(['stock.adjust']));
    expect(await puede(VENDEDOR, 'stock.adjust')).toBe(true);
    expect(await puede(VENDEDOR, 'sales.create')).toBe(false);
  });

  test('un dueño no puede usar un código y perder su negocio', async () => {
    await expect(entrar(AJENO, await invitar([]))).rejects.toThrow('ya_tiene_negocio');
  });
});
