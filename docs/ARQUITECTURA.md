# Arquitectura — OutOfStock v2

> Estado actual del código y arquitectura objetivo. Ver también [VISION.md](VISION.md) y [ROADMAP.md](ROADMAP.md).
> Lo que se aprendió de la v1 (problemas de diseño) está en [v1/ARQUITECTURA.md](v1/ARQUITECTURA.md).

## 1. Estado actual (2026-12-21, Fase 0)

Esqueleto listo, sin backend todavía.

| Pieza | Versión / estado |
|---|---|
| UI | Ionic 9 + Vue 3.5 (`<script setup>`) |
| Estado | Pinia 4 (aún sin stores) |
| Rutas | `@ionic/vue-router` + vue-router 5; una página temporal (`HomePage.vue`) |
| Lenguaje | TypeScript 6, modo estricto (incluye `noUncheckedIndexedAccess`) |
| Build | Vite 8 (Rolldown); quita `console.log/info/debug` en producción |
| PWA | `vite-plugin-pwa` 2: la app se guarda para abrir sin internet |
| Pruebas | Vitest 5 + jsdom; 33 pruebas de `src/models/` traídas de la v1 |
| Calidad | ESLint 10 (flat config) + `vue-tsc`; GitHub Actions corre lint, pruebas y build |
| Backend | Ninguno aún → Supabase en la Fase 1 |

`src/models/` (Product, Sale, Client) viene de la v1 con sus pruebas: sirve como base de las funciones de cálculo, pero sus tipos siguen el modelo viejo (un solo `stock` editable, una unidad por producto). Se adaptan al modelo nuevo en las Fases 2–4.

## 2. Arquitectura objetivo

### Principio: offline-first con libro de movimientos

```
 UI (Ionic/Vue)
   │  lee de
   ▼
 Pinia stores ──lee/escribe──► IndexedDB (datos locales + cola de salida "outbox")
                                     │  cuando hay internet
                                     ▼
                               Sync service ──► Supabase (Postgres)
                                     ▲               │
                                     └── descarga ◄──┘ cambios desde la última sync
```

- Cada operación (venta, compra, ajuste, abono, cierre de caja) se guarda como un **registro nuevo** con UUID creado en el celular. Nunca se "edita el stock".
- La cola de salida se envía en orden; el servidor hace *upsert* idempotente (si el UUID ya existe, lo ignora), así reintentar nunca duplica.
- **Stock = suma de movimientos**. Dos celulares vendiendo offline simplemente agregan movimientos; al sincronizar, el total cuadra solo. Si queda negativo se marca para revisión en vez de bloquear la venta.
- Anular una venta = crear un movimiento inverso (auditable).
- El service worker solo guarda **la app** (HTML/JS/CSS). Los **datos** los maneja la app en IndexedDB; por eso no hay reglas de caché para Supabase en `vite.config.ts`.

### Modelo de datos propuesto

| Tabla | Para qué | Campos clave |
|---|---|---|
| `businesses` | El negocio (tenant). Hoy: uno solo | `id, name` |
| `members` | Usuarios del negocio y su rol | `user_id, business_id, role (owner/seller)` |
| `stores` | Punto de venta (uno por defecto) | `id, business_id, name` |
| `products` | Producto base, se cuenta en unidades | `id, name, category, cost_per_unit, min_stock, active` |
| `presentations` | Cómo se compra/vende | `product_id, name (Unidad/Six/Canasta), units (1/6/30), sale_price, barcode, for_sale, for_purchase` |
| `stock_movements` | Libro de inventario | `id, store_id, product_id, qty (± unidades), type (purchase/sale/adjust/waste/count/void), ref_id, unit_cost, created_by, created_at` |
| `purchases` + `purchase_items` | Compras al proveedor | `supplier, total, items(presentation, qty, cost)` |
| `sales` + `sale_items` | Ventas | `id, number, store_id, customer_id?, payment_method (cash/transfer/credit), total, cost_total, cash_session_id, status` |
| `customers` | Clientes reales | `id, name, phone` |
| `customer_payments` | Abonos a fiados | `customer_id, amount, method, cash_session_id` |
| `cash_sessions` | Caja | `opened_by, opening_cash, closed_at, counted_cash, expected_cash, difference` |

Saldo del cliente = ventas a crédito − abonos. Ganancia = Σ (precio − costo) guardando el costo en el momento de la venta.

Todas las tablas llevan `business_id`, `created_at`, `updated_at` y, cuando aplica, `deleted_at` (borrado lógico) para que la sincronización pueda descargar "lo que cambió desde X".

### Backend

**Decisión (2026-12-20): Supabase** (Postgres administrado + Auth + Row Level Security).

| Criterio | Supabase | Amplify Gen 2 (AWS) | Firebase |
|---|---|---|---|
| Encaja con inventario/dinero (relacional, reportes SQL, transacciones) | ✅ Muy bien | ⚠️ DynamoDB obliga a diseñar accesos por adelantado | ⚠️ Agregaciones y reportes incómodos |
| Offline | Se hace con nuestra outbox en IndexedDB | Igual | ✅ Incluido |
| Multi-negocio y permisos | ✅ RLS por `business_id` | ✅ con reglas de autorización | ✅ con reglas |
| Complejidad para 1 persona | Baja | Alta (CloudFormation, AppSync, IAM) | Baja |
| Costo inicial | Gratis (plan free) | Casi gratis, más fácil equivocarse | Gratis |
| Valor de portafolio | SQL + Postgres + RLS (muy demandado) | AWS (muy demandado) | Medio |

Precaución del plan gratuito: el proyecto se pausa tras ~1 semana sin actividad; con uso diario no aplica, pero conviene tener respaldo.

### Plan de conexión a Supabase (Fase 1)

1. **Proyecto Supabase** (lo crea el dueño en supabase.com, con guía): región cercana; guardar la contraseña de la base en un lugar seguro. Copiar `Project URL` y la **llave pública** (publishable, antes "anon") a `.env.local` como `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (plantilla en `.env.example`). La llave pública es segura en el navegador porque la protección la dan las políticas RLS. La llave **secreta / service_role nunca** va al front, al repo ni al chat.
2. **Esquema versionado** en `supabase/migrations/*.sql` (Supabase CLI: `npx supabase init`, `npx supabase db push`). Nada de crear tablas a mano en el panel sin migración.
3. **RLS en todas las tablas**: un usuario solo ve filas cuyo `business_id` está en sus `members`; escrituras de dueño vs. vendedor según rol. Funciones SQL `is_member(business_id)` / `has_role(business_id, role)` para no repetir reglas.
4. **Auth**: Supabase Auth con email + contraseña (y confirmación por email). Al registrarse, una función crea el `business`, la `store` por defecto y el `member` con rol `owner`.
5. **Front**: un solo cliente en `src/services/supabase.ts` (`@supabase/supabase-js`). El rol sale de `members`.
6. **Sync** (Fase 3): la outbox envía con `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`; la descarga pide filas con `updated_at > última_sync`.
7. **Respaldo**: exportar con `npx supabase db dump` de forma periódica (o plan Pro cuando el negocio dependa de la app).

### Estructura de carpetas

```
src/
  models/      tipos + funciones puras (precio, conversiones, saldos) → con pruebas
  db/          IndexedDB: esquema, outbox, lectura local            (Fase 3)
  sync/        cola de salida, descarga incremental, conexión       (Fase 3)
  services/    cliente del backend: único lugar que conoce Supabase (Fase 1)
  stores/      Pinia: estado de pantalla; lee de db/, escribe vía outbox
  views/       páginas
  components/  componentes reutilizables
  router/      rutas (cada página con import() → archivo propio)
  theme/       colores de Ionic
tests/unit/    pruebas (Vitest), mismo orden que src/
docs/          visión, arquitectura, roadmap, bitácora; docs/v1/ = historial de la v1
```
