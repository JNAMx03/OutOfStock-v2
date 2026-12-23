# supabase/

Base de datos del proyecto, como código.

- `migrations/`: cambios de la base, en orden. **Una migración ya aplicada no se edita**: se crea otra (`npx supabase migration new nombre`).
- `config.jsonc`: configuración de la CLI para uso local. No contiene secretos.

Las reglas se prueban sin internet ni Docker en `tests/db/` (`npm test`).

- `functions/`: código que corre en el servidor de Supabase. `sellers` crea cuentas de vendedor.

Desplegar una función: `npx supabase@latest functions deploy sellers --use-api`

Si algo da error 403, revisa la cuenta: `npx supabase@latest projects list` debe mostrar `OutOfStock-v2`. La sesión de la CLI es una sola para todo el computador; se cambia con `npx supabase@latest login`.

Aplicar las migraciones pendientes a la nube: `npx supabase@latest db push --remote` (sin `--remote`, la CLI busca una base local).
