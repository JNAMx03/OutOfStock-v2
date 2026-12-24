// Postgres en memoria (PGlite) con las migraciones reales, para probar las reglas de acceso.

import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

export type Fila = Record<string, unknown>;

export async function crearBase(): Promise<PGlite> {
  const db = new PGlite();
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
  return db;
}

/** Ejecuta SQL como lo haría la app con la sesión de ese usuario (null = sin sesión). */
export function comoUsuario(db: PGlite, usuario: string | null, sql: string, params: unknown[] = []): Promise<Fila[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [usuario ?? '']);
    await tx.exec(`set local role ${usuario ? 'authenticated' : 'anon'}`);
    return (await tx.query<Fila>(sql, params)).rows;
  });
}
