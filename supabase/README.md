# supabase/

Base de datos del proyecto, como código.

- `migrations/`: cambios de la base, en orden. **Una migración ya aplicada no se edita**: se crea otra (`npx supabase migration new nombre`).
- `config.jsonc`: configuración de la CLI para uso local. No contiene secretos.

Las reglas se prueban sin internet ni Docker en `tests/db/` (`npm test`).

Aplicar las migraciones pendientes a la nube: `npx supabase@latest db push --remote` (sin `--remote`, la CLI busca una base local).
