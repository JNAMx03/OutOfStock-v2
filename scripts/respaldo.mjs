// Copia de seguridad de la base de la nube:  npm run respaldo
//
// Usa la sesión de Supabase de esta terminal (no pide la contraseña de la base)
// y pg_dump, de las herramientas de PostgreSQL. La copia queda FUERA del
// proyecto, porque lleva datos de clientes y el repositorio es público.
// Cómo instalar y cómo restaurar: docs/RESPALDO.md

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROYECTO = fileURLToPath(new URL('..', import.meta.url));
const VERSION = 17; // la de la base en Supabase; pg_dump debe ser igual o más nuevo

function salir(mensaje) {
  console.error(`\nNo se hizo el respaldo. ${mensaje}`);
  process.exit(1);
}

function buscarPgDump() {
  const carpeta = 'C:/Program Files/PostgreSQL';
  const versiones = existsSync(carpeta) ? readdirSync(carpeta).map(Number).filter((v) => v >= VERSION).sort((a, b) => a - b) : [];
  const candidatos = [...versiones.map((v) => `${carpeta}/${v}/bin/pg_dump.exe`), 'pg_dump'];
  for (const programa of candidatos) {
    const { stdout, status } = spawnSync(programa, ['--version'], { encoding: 'utf8' });
    if (status === 0 && Number(/(\d+)\./.exec(stdout)?.[1]) >= VERSION) return programa;
  }
  return salir(`Falta PostgreSQL ${VERSION}. Mira docs/RESPALDO.md.`);
}

/** Supabase crea un acceso temporal; "--dry-run" lo entrega sin copiar nada. Nunca se muestra. */
function pedirAcceso() {
  const { stdout, stderr } = spawnSync('npx -y supabase@latest db dump --remote --dry-run', { cwd: PROYECTO, encoding: 'utf8', shell: true });
  const acceso = Object.fromEntries([...stdout.matchAll(/^export (PG[A-Z]+)="?(.*?)"?\r?$/gm)].map(([, k, v]) => [k, v]));
  if (!acceso.PGHOST || !acceso.PGPASSWORD) {
    console.error(stderr);
    salir('Supabase no dio acceso. Revisa el internet y que hayas entrado con: npx supabase@latest login');
  }
  return { ...acceso, PGSSLMODE: 'require' };
}

/** Carga la copia en una base vacía en memoria. Devuelve cuántas filas quedaron por tabla. */
export async function comprobar(datos) {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
  // Las cuentas las maneja Supabase: basta una tabla con las mismas columnas
  for (const tabla of ['users', 'identities']) {
    const columnas = new RegExp(`^INSERT INTO auth\\.${tabla} \\((.*?)\\)`, 'm').exec(datos)?.[1]?.split(', ') ?? ['id'];
    await db.exec(`create table auth.${tabla} (${columnas.map((c) => `${c} ${c === 'id' ? 'uuid primary key' : 'text'}`).join(', ')})`);
  }
  const carpeta = join(PROYECTO, 'supabase/migrations');
  for (const archivo of readdirSync(carpeta).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(carpeta, archivo), 'utf8'));
  }
  // Los "\restrict" son órdenes para psql, no SQL
  await db.exec(datos.replace(/^\\(un)?restrict .*$/gm, ''));
  const { rows } = await db.query(`select schemaname as esquema, tablename as tabla from pg_catalog.pg_tables
    where schemaname in ('public', 'auth') order by 1, 2`);
  const filas = {};
  for (const { esquema, tabla } of rows) {
    filas[`${esquema}.${tabla}`] = Number((await db.query(`select count(*) as n from ${esquema}."${tabla}"`)).rows[0].n);
  }
  await db.close();
  return filas;
}

async function respaldar() {
  const pgDump = buscarPgDump();
  console.log('Pidiendo acceso a Supabase…');
  const env = { ...process.env, ...pedirAcceso() };
  const copiar = (...opciones) => {
    try {
      return execFileSync(pgDump, ['--role', 'postgres', ...opciones], { env, encoding: 'utf8', maxBuffer: 1024 ** 3 });
    } catch {
      return salir('pg_dump falló; el motivo está arriba.');
    }
  };

  console.log('Copiando…');
  // --inserts: más lento que lo normal, pero se puede leer y cargar en cualquier parte
  const datos = copiar('--data-only', '--inserts', '--column-inserts',
    '--table', 'public.*', '--table', 'auth.users', '--table', 'auth.identities');
  const estructura = copiar('--schema-only', '--schema', 'public', '--schema', 'private');

  const ahora = new Date();
  const fecha = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60_000).toISOString().slice(0, 16).replace('T', '_').replace(':', '');
  const destino = join(homedir(), 'Respaldos OutOfStock', fecha);
  mkdirSync(destino, { recursive: true });
  writeFileSync(join(destino, 'datos.sql'), datos);
  writeFileSync(join(destino, 'estructura.sql'), estructura);

  console.log('Comprobando que se pueda restaurar…');
  let filas;
  try {
    // Se lee del disco: se comprueba el archivo que quedó, no la memoria
    filas = await comprobar(readFileSync(join(destino, 'datos.sql'), 'utf8'));
  } catch (error) {
    console.error(`\nLa copia quedó en ${destino}, pero NO pasó la comprobación: ${error.message}`);
    process.exit(1);
  }
  const NOMBRES = {
    'auth.users': 'Cuentas', 'public.products': 'Productos', 'public.customers': 'Clientes',
    'public.sales': 'Ventas', 'public.purchases': 'Compras', 'public.stock_movements': 'Movimientos de inventario',
    'public.customer_movements': 'Fiados y abonos',
  };
  console.log('\nRespaldo listo y comprobado:');
  for (const [tabla, nombre] of Object.entries(NOMBRES)) console.log(`  ${nombre}: ${filas[tabla]}`);
  if (!filas['auth.users'] || !filas['public.businesses']) salir('La copia no trae cuentas o negocio: algo faltó.');
  console.log(`\nCarpeta: ${destino}\nGuárdala también en otro lugar (una USB, por ejemplo). Lleva datos de clientes: no la compartas.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await respaldar();
