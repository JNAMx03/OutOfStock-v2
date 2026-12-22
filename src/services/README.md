# services/

Único lugar del código que habla con el backend (Supabase). Las páginas y stores nunca llaman a Supabase directamente.
`supabase.ts` es el cliente; `auth.ts`, las cuentas y la pertenencia al negocio; `database.types.ts` se genera desde la base.
