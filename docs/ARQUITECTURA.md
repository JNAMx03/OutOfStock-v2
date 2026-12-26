# Arquitectura — OutOfStock v2

> Estado actual del código y arquitectura objetivo. Ver también [VISION.md](VISION.md) y [ROADMAP.md](ROADMAP.md).
> Lo que se aprendió de la v1 (problemas de diseño) está en [v1/ARQUITECTURA.md](v1/ARQUITECTURA.md).

## 1. Estado actual (2026-12-22, Fase 1 en curso)

Cuentas, negocios y permisos sobre Supabase. Todavía no hay productos ni ventas.

| Pieza | Versión / estado |
|---|---|
| UI | Ionic 9 + Vue 3.5 (`<script setup>`) |
| Estado | Pinia 4; `stores/session.ts` (usuario, negocio, permisos) |
| Rutas | `@ionic/vue-router` + vue-router 5; páginas de cuenta e inicio provisional |
| Lenguaje | TypeScript 6, modo estricto (incluye `noUncheckedIndexedAccess`) |
| Build | Vite 8 (Rolldown); quita `console.log/info/debug` en producción |
| PWA | `vite-plugin-pwa` 2: la app se guarda para abrir sin internet |
| Pruebas | Vitest 5: funciones y sesión (jsdom), reglas de la base (PGlite) |
| Calidad | ESLint 10 (flat config) + `vue-tsc`; GitHub Actions corre lint, pruebas y build |
| Backend | Supabase: Auth + Postgres con RLS |

`src/models/` (Product, Sale, Client) viene de la v1 con sus pruebas: sirve como base de las funciones de cálculo, pero sus tipos siguen el modelo viejo (un solo `stock` editable, una unidad por producto). Se adaptan al modelo nuevo en las Fases 2–4.

### Cuentas y sesión

1. **Registro:** nombre, correo, clave y si crea un negocio o trae un código. Esa elección se guarda en los datos del usuario hasta que confirme el correo.
2. **Enlace del correo:** vuelve a la app con la sesión, `/bienvenida` completa la elección y pasa al inicio. Si el código falla, muestra el formulario.
3. **Abrir la app:** usa la copia guardada en el celular al instante y verifica en segundo plano. Sin internet sigue funcionando, aunque la sesión haya vencido.
4. **Permisos:** se vuelven a leer al abrir, al volver a la app y al recuperar la conexión. La copia local solo decide qué se muestra; los datos los protege la base.

`router/access.ts` decide a qué página puede entrar cada estado: `guest`, `unknown`, `no-business`, `disabled`, `temporary-password` o `member`. Una página sin `meta.access` exige `member`.

### Cuentas de vendedor

La app llama a la función del servidor `supabase/functions/sellers/`, porque crear cuentas o cambiar claves ajenas exige la llave secreta, que nunca está en la app.

- `index.ts` conecta con Supabase y exige una sesión válida; `logic.ts` tiene las reglas y se prueba con Vitest.
- **Crear:** solo el dueño de ese negocio. Si no se puede agregar al negocio, borra la cuenta recién creada.
- **Clave temporal:** solo a vendedores activos de su negocio, y nunca a quien use la misma cuenta en otro.
- La clave se muestra una vez y no se guarda ni se registra. El usuario queda con `must_change_password` y no pasa de `/nueva-clave` hasta poner la suya. Esa marca es una comodidad de la app, no una barrera de la base.
- Permisos, desactivar y códigos no usan la función: van directo a la base, protegidos por RLS.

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
| `members` | Usuarios del negocio, su rol y sus permisos | `user_id, business_id, role (owner/seller), display_name, permissions[], active` |
| `invitations` | Códigos de un solo uso para vendedores | `business_id, code, permissions[], expires_at, used_by, used_at` |
| `stores` | Punto de venta (uno por defecto) | `id, business_id, name` |
| `products` ✅ | Producto base, se cuenta en unidades | `id, name, min_units, active` |
| `presentations` ✅ | Cómo se compra y se vende | `product_id, name (Lata/Sixpack/Paca), units (1/6/24), price, for_sale, for_purchase` |
| `stock_movements` ✅ | Libro de inventario | `id, seq, store_id, product_id, qty (± unidades), type (purchase/count/waste/own_use/void), counted, purchase_id, created_by` |
| `purchases` ✅ | Compras al proveedor | `id, supplier, created_by, voided_at` |
| `purchase_costs`, `product_costs` ✅ | Lo pagado por línea y el costo promedio (requieren `costs.view`) | `movement_id, total` · `product_id, average` |
| `sales` ✅ | Ventas | `id, customer_id, method (cash/transfer/credit), discount, total, sold_at, created_at, voided_at` |
| `sale_items` ✅ | Líneas, con copia de la presentación y del precio | `sale_id, product_id, presentation, units, quantity, price, list_price` |
| `sale_costs` ✅ | Lo que costó cada línea al venderla (requiere `costs.view`) | `sale_item_id, total` |
| `customers` ✅ | Clientes reales | `id, name, phone, note, active` |
| `customer_movements` ✅ | Cuaderno de fiados y abonos | `customer_id, type (debt/payment/void), amount (±), method, void_of` |
| `cash_sessions` | Caja | `opened_by, opening_cash, closed_at, counted_cash, expected_cash, difference` |

✅ = ya existe en `supabase/migrations/`.

Saldo del cliente = suma de sus movimientos. Ganancia = Σ (cobrado − costo) guardando el costo en el momento de la venta (ver "Ganancias").

### Reglas del inventario

- Movimientos, compras y fiados **solo se escriben con funciones SQL** (`register_purchase`, `register_count`, `register_loss`, `register_customer_movement`…), que comprueban el permiso. Nadie edita ni borra filas; un error se corrige anulando.
- El celular genera el `id`: si se pierde la respuesta y se reintenta, la operación no se duplica.
- **Un conteo es la verdad de ese momento.** Anular una compra anterior a un conteo no cambia las existencias.
- El costo promedio se recalcula recorriendo la historia del producto en orden (`seq`).
- **Venta (`register_sale`)**: crea al cliente si es nuevo, descuenta inventario y anota la deuda, todo o nada.
- Una venta puede llegar tarde. Se envía hace cuántos segundos se hizo, no la hora, por si el reloj del celular está mal. Si hubo un conteo entre la venta y su llegada, no se vuelve a restar.
- Una venta con un precio viejo **se acepta** (la cerveza ya se entregó) y se guarda también el precio de lista, para que la diferencia quede a la vista. La app no deja que un vendedor cambie el precio, pero la base no lo rechaza. La rebaja sí la exige la base solo a dueños.
- Cada vendedor ve sus ventas. Las ve todas quien tenga `sales.void` o `reports.view`.
- Existencias y saldos son vistas (`product_stock`, `customer_balances`) con `security_invoker`: respetan RLS.

### Ventas, abonos y fiados sin internet

- Toda venta, abono y fiado se guarda primero en IndexedDB (`src/db/database.ts`) y después se sube (`src/sync/pushPending.ts`, `src/stores/outbox.ts`), haya señal o no. Es una sola fila, en orden de hora: un abono puede ser de una venta que tampoco ha subido.
- `src/stores/catalog.ts` tiene la copia de productos y clientes (Inicio, Vender y Clientes) con lo pendiente ya contado. Al subir algo, la copia se corrige en la misma transacción (`finishPending`): si la señal se va otra vez, no reaparece una deuda pagada.
- Un abono mayor que la deuda (por ejemplo, porque otro celular ya lo anotó) se rechaza y queda avisado para reintentar o borrar. Dos abonos **parciales** iguales no se pueden distinguir de dos pagos reales: entran los dos.
- Se intenta al guardar, al volver la conexión, al reabrir la app y cada 30 segundos mientras falte algo. En orden y con el mismo `id`: no se duplican.
- Falla de red, sesión vencida o servidor caído: la venta espera. Si la base la **rechaza** (por ejemplo, sin permiso), se muestra con el motivo para reintentar o borrar. Una que solo espera no se puede borrar, porque quizá ya llegó.
- Cada venta pendiente es de quien la hizo: otra persona en el mismo celular no la ve ni la sube. Cerrar sesión avisa y no la borra.
- Productos y clientes se descargan completos (son pocos) y se guarda una copia por usuario, sin costos. En pantalla se les descuenta lo pendiente. La copia se borra al cerrar sesión.
- Lo demás (inventario, compras, crear o editar clientes sueltos, anular, historial completo) necesita internet.

### Dinero

- El saldo **no se guarda**: `private.dinero` junta ventas pagadas, abonos, compras (siempre en efectivo) y lo que se mete o se saca a mano (`money_movements`). Lo anulado no cuenta.
- `money_balance` y `money_entries` suman todo aunque quien consulta no pueda ver costos; por eso piden `reports.view`. Un vendedor no lo tiene al empezar.
- El saldo puede dar negativo: falta anotar el dinero que ya había. La pantalla lo explica.
- `cash.manage` queda reservado para la caja diaria opcional. La app no muestra su interruptor (`VISIBLE_PERMISSIONS`).

### Ganancias

- `profit_report(negocio, desde, hasta)` calcula todo al consultar; no guarda nada. Pide `reports.view` y `costs.view`.
- `profit_by_day(negocio, medianoches)` llama a `profit_report` una vez por día, para la gráfica de Inicio.
- Una venta pagada cuenta el día que se vende. Un fiado cuenta cuando se abona, en proporción a lo pagado y empezando por la deuda más vieja del cliente.
- Costo: el de `sale_costs`. Si la venta se hizo antes de conocer el costo, se usa el promedio actual. Si tampoco hay, lo cobrado se muestra aparte y no suma.
- Lo dañado y lo consumido se muestran aparte, al costo de hoy. El dinero que se mete o se saca no afecta la ganancia.
- Las fechas (día, semana desde el lunes, mes) las pone el celular según su hora: `periodRange` en `src/models/Profit.ts`.

### Permisos

El dueño siempre puede todo. A cada vendedor se le guarda una lista en `members.permissions`:

| Permiso | Permite | Vendedor nuevo |
|---|---|---|
| `sales.create` | Vender | ✅ |
| `stock.view` | Ver existencias | ✅ |
| `cash.manage` | Abrir y cerrar su caja | ✅ |
| `sales.credit` | Vender fiado y recibir abonos | |
| `sales.void` | Anular ventas | |
| `stock.adjust` | Ajustes, mermas y conteo | |
| `products.manage` | Crear y editar productos y precios | |
| `purchases.create` | Registrar compras al proveedor | |
| `costs.view` | Ver costos | |
| `reports.view` | Ver y anotar el dinero; con `costs.view`, también las ganancias | |

- Las reglas RLS preguntan con `private.tiene_permiso(business_id, 'permiso')`. La app también esconde botones, pero **quien protege es la base**.
- RLS filtra filas, no columnas: para que un vendedor sin `costs.view` no pueda leer costos, **los costos irán en tablas aparte** (Fases 2 y 3), no en `products`, `stock_movements` ni `sale_items`.
- A un vendedor no se le borra: se desactiva (`active = false`) y se conserva su historial.
- Sin internet, un cambio de permisos llega al celular al sincronizar; el servidor lo aplica siempre.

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
2. **Esquema versionado** en `supabase/migrations/*.sql` (Supabase CLI: `npx supabase init`, `npx supabase@latest db push --remote`). Nada de crear tablas a mano en el panel sin migración.
3. **RLS en todas las tablas**: un usuario solo ve filas cuyo `business_id` está en sus `members`; escrituras de dueño vs. vendedor según rol. Funciones SQL `private.es_miembro`, `private.es_dueno` y `private.tiene_permiso` para no repetir reglas.
4. **Auth**: Supabase Auth con email + contraseña (y confirmación por email). Tras registrarse y confirmar el correo, la app llama a `create_business`, que crea el `business`, la `store` por defecto y el `member` con rol `owner`. Quien tiene un código llama a `redeem_invitation`.
5. **Front**: un solo cliente en `src/services/supabase.ts` (`@supabase/supabase-js`). El rol sale de `members`.
6. **Sync** (Fase 3) ✅ para ventas: ver "Ventas sin internet".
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
