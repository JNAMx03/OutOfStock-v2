# Respaldo de la base

`npm run respaldo` copia los datos de Supabase a tu computador y comprueba que la copia se pueda restaurar, cargándola en una base vacía en memoria.

## Instalar (una sola vez)

Solo las herramientas de PostgreSQL 17, sin servidor. Windows pide permiso de administrador:

```powershell
winget install --id PostgreSQL.PostgreSQL.17 --exact --override "--mode unattended --unattendedmodeui minimal --disable-components server,pgAdmin,stackbuilder"
```

## Hacer un respaldo

Desde la carpeta del proyecto, con la sesión de Supabase iniciada (`npx supabase@latest login`):

```powershell
npm run respaldo
```

Queda en `C:\Users\<tu usuario>\Respaldos OutOfStock\<fecha>`:

- `datos.sql`: negocio, productos, ventas, clientes, fiados y las cuentas (con sus claves cifradas).
- `estructura.sql`: las tablas y reglas de ese día, como referencia. Las oficiales son las de `supabase/migrations/`.

**Hazlo cada semana, y siempre antes de una migración.** Guarda una copia fuera del computador. Lleva datos de clientes: no la subas a GitHub ni la compartas.

No incluye la función `sellers` (está en el repositorio) ni la configuración del panel de Supabase.

## Restaurar

Siempre en un proyecto de Supabase **nuevo y vacío**, nunca encima del que está en uso:

1. Enlazar el proyecto nuevo y crear las tablas: `npx supabase@latest db push --remote`.
2. Cargar `datos.sql` con `psql`, usando la dirección de conexión del proyecto nuevo.
3. Publicar la función `sellers` y cambiar las variables `VITE_*` en Cloudflare.

Este procedimiento completo todavía no se ha ensayado en un proyecto real; lo comprobado es que los datos cargan en una base vacía con nuestras migraciones.
