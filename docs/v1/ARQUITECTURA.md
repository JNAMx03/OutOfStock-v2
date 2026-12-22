# Arquitectura — OutOfStock

> Estado actual del código y arquitectura objetivo. Ver también [VISION.md](VISION.md) y [ROADMAP.md](ROADMAP.md).

## 1. Estado actual (diciembre 2026)

### Stack
Ionic 8 + Vue 3 (`<script setup>`) + TypeScript + Pinia, PWA con `vite-plugin-pwa`, Capacitor configurado (sin plataformas nativas agregadas). AWS Amplify Gen 1: Cognito (login real), Pinpoint, y dos tablas DynamoDB (`Stores`, `Products`) creadas pero **sin usarse** desde el código.

### Capas
```
views/ (páginas)  →  stores/ (Pinia)  →  services/ (AWS + caché IndexedDB)
                         ↑
                    models/ (tipos y funciones puras)
```

### De dónde salen los datos hoy
| Módulo | Fuente real |
|---|---|
| Login / registro | AWS Cognito ✅ |
| Tiendas | Datos mock + caché IndexedDB |
| Productos | Datos mock + caché IndexedDB |
| Ventas | Caché IndexedDB (solo local) |
| Notificaciones | `localStorage` |
| Personal | `localStorage` |
| Clientes / Finanzas | Calculados a partir de las ventas |

Todo vive solo en el celular: si se borra el navegador o se cambia de equipo, **los datos se pierden**, y dos empleados no ven lo mismo.

### Problemas de diseño detectados
1. **Stock como número editable** (`product.stock`): con dos celulares vendiendo sin internet, los cambios se pisan.
2. **Una sola unidad por producto** (`ProductUnit`): no hay conversión canasta → unidades ni precios por presentación.
3. **Clientes derivados de ventas** con ID = teléfono o nombre normalizado: un error de escritura crea otro cliente; no hay abonos independientes de una venta.
4. **Cliente obligatorio en cada venta** (commit `c32aa62`): frena la venta rápida de mostrador.
5. **Rol fijo en `owner`** al iniciar sesión: los permisos por rol no se pueden probar.
6. Sin caja / cierre diario.
7. Varios archivos vacíos (`api.ts`, `auth.service.ts`, `inventory.service.ts`, `stores/inventory.ts`).
8. Calidad: 2 errores de lint en `SideMenu.vue`; test unitario de plantilla; `drop_console` de terser no aplica porque se minifica con esbuild; `appId` = `io.ionic.starter`; logs de depuración en `stores.services.ts`.

Lo que **sí** está bien encaminado y se reutiliza: la UI y la navegación por tabs, el guard de rutas por rol, el servicio de caché IndexedDB, el banner offline y la configuración PWA.

## 2. Arquitectura objetivo

### Principio: offline-first con libro de movimientos

```
 UI (Ionic/Vue)
   │  lee de
   ▼
 Pinia stores ──lee/escribe──► IndexedDB (datos locales + cola de salida "outbox")
                                     │  cuando hay internet
                                     ▼
                               Sync service ──► Backend (Postgres)
                                     ▲               │
                                     └── descarga ◄──┘ cambios desde la última sync
```

- Cada operación (venta, compra, ajuste, abono, cierre de caja) se guarda como un **registro nuevo** con UUID creado en el celular. Nunca se "edita el stock".
- La cola de salida se envía en orden; el servidor hace *upsert* idempotente (si el UUID ya existe, lo ignora), así reintentar nunca duplica.
- **Stock = suma de movimientos**. Dos celulares vendiendo offline simplemente agregan movimientos; al sincronizar, el total cuadra solo. Si queda negativo se marca para revisión en vez de bloquear la venta.
- Anular una venta = crear un movimiento inverso (auditable).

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

### Backend recomendado

**Decisión (2026-12-20): Supabase** (Postgres administrado + Auth + Row Level Security).

| Criterio | Supabase | Amplify Gen 2 (AWS) | Firebase |
|---|---|---|---|
| Encaja con inventario/dinero (relacional, reportes SQL, transacciones) | ✅ Muy bien | ⚠️ DynamoDB obliga a diseñar accesos por adelantado | ⚠️ Agregaciones y reportes incómodos |
| Offline | Se hace con nuestra outbox (ya tenemos IndexedDB) | Igual (DataStore no existe en Gen 2) | ✅ Incluido |
| Multi-negocio y permisos | ✅ RLS por `business_id` | ✅ con reglas de autorización | ✅ con reglas |
| Complejidad para 1 persona | Baja | Alta (CloudFormation, AppSync, IAM) | Baja |
| Costo inicial | Gratis (plan free) | Casi gratis, más fácil equivocarse | Gratis |
| Valor de portafolio | SQL + Postgres + RLS (muy demandado) | AWS (muy demandado) | Medio |

Por qué no seguir con lo actual: Amplify **Gen 1** está en modo legado (AWS recomienda Gen 2), el código aún no usa DynamoDB, y el problema principal (offline + consistencia del stock) se resuelve igual de bien en Postgres con mucho menos trabajo. Migrar ahora cuesta poco porque casi no hay backend escrito; lo único real es el login con Cognito.

Precaución del plan gratuito de Supabase: el proyecto se pausa tras ~1 semana sin actividad; con uso diario no aplica, pero conviene tener respaldo.

Alternativa válida si se quiere priorizar aprender AWS: Amplify Gen 2 con el mismo diseño de movimientos y outbox. El front no cambia: solo cambia `services/`.

### Plan de migración a Supabase

1. **Proyecto Supabase** (lo crea el dueño en supabase.com): región cercana, guardar `Project URL` y `anon key` en `.env.local` como `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (la anon key es pública por diseño; la seguridad la dan las políticas RLS). La `service_role` key **nunca** va al front ni al repo.
2. **Esquema versionado** en `supabase/migrations/*.sql` (Supabase CLI: `npx supabase init`, `npx supabase db push`). Nada de crear tablas a mano en el panel sin migración.
3. **RLS en todas las tablas**: un usuario solo ve filas cuyo `business_id` está en sus `members`; escrituras de dueño vs. vendedor según rol. Función SQL `is_member(business_id)` / `has_role(business_id, role)` para no repetir reglas.
4. **Auth**: Supabase Auth con email + contraseña (y confirmación por email). Al registrarse, una función crea el `business`, la `store` por defecto y el `member` con rol `owner`.
5. **Front**: un solo cliente en `src/services/supabase.ts` (`@supabase/supabase-js`). `stores/auth.ts` deja de importar `aws-amplify/auth`. El rol sale de `members`.
6. **Sync**: la outbox de IndexedDB envía con `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`; la descarga pide filas con `updated_at > última_sync`.
7. **Retirar Amplify**: quitar `aws-amplify`, `@aws-amplify/ui-vue`, `src/aws-exports.d.js`, la regla de caché `*.amazonaws.com` del service worker y la carpeta `amplify/`. Antes, eliminar los recursos en AWS (`amplify delete` o desde la consola) para no generar costos. No hay datos reales que migrar.
8. **Respaldo**: el plan gratuito no incluye backups descargables; exportar con `npx supabase db dump` de forma periódica (o pasar al plan Pro cuando el negocio dependa de la app).

### Estructura de carpetas objetivo

```
src/
  models/        tipos + funciones puras (precio, conversiones, saldos) → con tests
  db/            IndexedDB: esquema, outbox, lectura local
  sync/          cola de salida, descarga incremental, estado de conexión
  services/      cliente del backend (único lugar que conoce Supabase/AWS)
  stores/        Pinia: estado de pantalla; lee de db/, escribe vía outbox
  views/ components/ router/ (como hoy)
```
