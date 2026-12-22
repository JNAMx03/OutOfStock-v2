# Visión del proyecto — OutOfStock

> Documento vivo. Se actualiza cada vez que cambia una decisión importante.
> Última actualización: 2026-12-20

## Origen

OutOfStock nació para controlar el inventario de un negocio propio de venta de cerveza. Mientras se construía, el alcance creció hacia una app de "gran tienda" (varias tiendas, roles, invitaciones, notificaciones, finanzas). Este documento reenfoca el proyecto: **primero resolver bien el negocio real, y diseñar para poder crecer después**, sin construir todavía lo que no se usa.

## Metas (en orden)

1. **Herramienta para mi negocio:** simple, rápida y confiable en el día a día.
2. **Mejorarla con el uso real** y luego **distribuirla** a otros negocios pequeños.
3. **Portafolio y aprendizaje:** arquitectura limpia, offline-first, pruebas, despliegue real.

## Perfil de uso actual (respuestas del dueño, 2026-12-07)

| Tema | Respuesta |
|---|---|
| Usuarios | El dueño + 1–3 empleados |
| Canal de venta | Mostrador / local |
| Dispositivo | Celular, **internet inestable** |
| Cómo compra | Por canasta / paca al proveedor |
| Cómo vende | Por unidad y por paquete (six, canasta, paca) |
| Caja | Hoy **no** se lleva cuadre; se quiere empezar |
| Urgente | Saber el stock, vender rápido, ganancias y cuadre de caja, controlar fiados |

## Lo que la app debe hacer muy bien (MVP)

1. **Venta rápida en mostrador** — pocos toques, funciona **sin internet** y sincroniza después. El cliente es opcional; solo es obligatorio si la venta es fiada.
2. **Inventario exacto** — comprar por canasta/paca y vender por unidad o paquete con conversión automática (ej. 1 canasta = 30 unidades). Entradas por compra, salidas por venta, ajustes y mermas, conteo físico.
3. **Fiados** — clientes reales con saldo, ventas a crédito y abonos.
4. **Caja diaria** — abrir con base, cerrar contando el efectivo; la app calcula lo esperado (efectivo vs. transferencias) y muestra la diferencia.
5. **Ganancias** — ventas, costo y utilidad del día/semana/mes; productos más vendidos; alertas de stock bajo.
6. **Dos roles** — Dueño (todo) y Vendedor (vender, ver stock, abrir/cerrar su caja). El rol "admin" queda para después.

## Lo que se congela (no se borra, se oculta o se pospone)

Lo que está oculto se controla con los interruptores de `src/config/features.ts` (`multiStore`, `staffInvites`).

- Gestión de varias tiendas en la UI (el modelo de datos sí conserva `storeId`, con una tienda por defecto).
- Invitaciones de personal por email → reemplazar por "el dueño crea la cuenta del vendedor" o un código de invitación.
- Preferencias avanzadas de notificaciones → solo alertas de stock bajo y de fiados vencidos.
- Analítica Pinpoint de AWS.
- App nativa con Capacitor → primero PWA instalable en Android; Capacitor cuando haga falta (escáner, impresora).

## Decisiones

| # | Decisión | Estado |
|---|---|---|
| D1 | Front: mantener Ionic 8 + Vue 3 + Pinia + TypeScript | Confirmada |
| D2 | Inventario basado en **movimientos** (libro de entradas/salidas), no en un número de stock editable | Propuesta |
| D3 | **Offline-first**: toda escritura va primero a IndexedDB (cola de salida) con IDs UUID generados en el celular, y se sincroniza al volver la conexión | Propuesta |
| D4 | Backend: **Supabase (Postgres + Auth + RLS)** en lugar de Amplify Gen 1 — ver justificación en [ARQUITECTURA.md](ARQUITECTURA.md#backend-recomendado) y plan en [ARQUITECTURA.md](ARQUITECTURA.md#plan-de-migración-a-supabase) | **Confirmada (2026-12-20)** |
| D5 | Modelo de datos multi-negocio desde el inicio (`business_id` en cada tabla) para poder distribuirla después sin rehacer la base | Propuesta |
| D6 | Primero PWA; Capacitor después | Propuesta |
