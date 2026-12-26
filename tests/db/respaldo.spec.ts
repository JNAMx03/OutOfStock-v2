// @vitest-environment node
// El respaldo se comprueba cargándolo en una base vacía (scripts/respaldo.mjs)
import { expect, test } from 'vitest';
// @ts-expect-error: es un .mjs sin tipos
import { comprobar } from '../../scripts/respaldo.mjs';

const U = '00000000-0000-4000-8000-000000000001';
const N = '00000000-0000-4000-8000-0000000000b1';
const C = '00000000-0000-4000-8000-0000000000c1';
// Con la forma en que escribe pg_dump
const datos = String.raw`\restrict abc123
SET statement_timeout = 0;
SELECT pg_catalog.set_config('search_path', '', false);
INSERT INTO auth.users (instance_id, id, email, is_sso_user, phone) VALUES (NULL, '${U}', 'ana@example.com', false, NULL);
INSERT INTO auth.identities (provider_id, user_id, id) VALUES ('x', '${U}', '${C}');
INSERT INTO public.businesses (id, name) VALUES ('${N}', 'Cervezas');
INSERT INTO public.customers (id, business_id, name, note, created_by) VALUES ('${C}', '${N}', 'D''Angelo; (casa 1)', 'dos
líneas', '${U}');
\unrestrict abc123
`;

test('una copia buena se restaura y cuenta sus filas', async () => {
  expect(await comprobar(datos)).toMatchObject({
    'auth.users': 1, 'auth.identities': 1, 'public.businesses': 1, 'public.customers': 1, 'public.sales': 0,
  });
}, 30_000);

test('una copia incompleta no pasa', async () => {
  await expect(comprobar(datos.replace(/^INSERT INTO public\.businesses.*$/m, ''))).rejects.toThrow('foreign key');
}, 30_000);
