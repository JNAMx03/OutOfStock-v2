# Visión del proyecto — OutOfStock

> Documento vivo. Se actualiza cada vez que cambia una decisión importante.
> Última actualización: 2026-12-21 (inicio de la v2)

## Origen

OutOfStock nació para controlar el inventario de un negocio propio de venta de cerveza. En la **v1** el alcance creció hacia una app de "gran tienda" (varias tiendas, roles, invitaciones, notificaciones, finanzas) con datos de prueba y AWS Amplify. En diciembre de 2026 se decidió reenfocar el proyecto y **empezar una v2 limpia**: primero resolver bien el negocio real y diseñar para poder crecer después, sin construir lo que no se usa. La v1 quedó congelada como referencia (ver [v1/](v1/) y el repo archivado `JNAMx03/OutOfStock-v1`).

## Metas (en orden)

1. **Herramienta para mi negocio:** simple, rápida y confiable en el día a día.
2. **Mejorarla con el uso real** y luego **distribuirla** a otros negocios pequeños.
3. **Portafolio y aprendizaje:** arquitectura limpia, offline-first, pruebas, despliegue real.

## Perfil de uso (respuestas del dueño)

| Tema | Respuesta |
|---|---|
| Usuarios | El dueño + 1–3 empleados |
| Canal de venta | Mostrador / local |
| Dispositivo | Celular, **internet inestable** |
| Qué vende | Solo cerveza en lata por ahora: 5 marcas. Sin envases retornables |
| Cómo compra | Pacas de 4 sixpacks (24 latas) |
| Cómo vende | Por sixpack, que es el precio base. No por lata, aunque se puede activar |
| Caja | Hoy **no** se lleva cuadre; se quiere empezar |
| Urgente | Saber el stock, vender rápido, ganancias y cuadre de caja, controlar fiados |

## Lo que la app debe hacer muy bien (MVP)

1. **Venta rápida en mostrador** — pocos toques, funciona **sin internet** y sincroniza después. El cliente es opcional; solo es obligatorio si la venta es fiada.
2. **Inventario exacto** — comprar por canasta/paca y vender por unidad o paquete con conversión automática (ej. 1 canasta = 30 unidades). Entradas por compra, salidas por venta, ajustes y mermas, conteo físico.
3. **Fiados** — clientes reales con saldo, ventas a crédito y abonos.
4. **Caja diaria** — abrir con base, cerrar contando el efectivo; la app calcula lo esperado (efectivo vs. transferencias) y muestra la diferencia.
5. **Ganancias** — ventas, costo y utilidad del día/semana/mes; productos más vendidos; alertas de stock bajo.
6. **Dos roles** — Dueño (todo) y Vendedor. Al vendedor el dueño le **añade o quita permisos** uno por uno; empieza con vender, ver stock y manejar su caja, sin ver costos ni ganancias.

## Lo que queda para después (no se construye en el MVP)

- Varias tiendas en la UI (el modelo de datos sí lleva `store_id`, con una tienda por defecto).
- Invitaciones de personal por email → en el MVP el dueño crea la cuenta del vendedor o le da un código.
- Rol "admin" y preferencias avanzadas de notificaciones → solo alertas de stock bajo y de fiados vencidos.
- App nativa con Capacitor → primero PWA instalable en Android; Capacitor cuando haga falta (escáner, impresora).

## Decisiones

| # | Decisión | Estado |
|---|---|---|
| D1 | Front: Ionic + Vue 3 + Pinia + TypeScript (en la v2: Ionic 9, Vue 3.5, Pinia 4, TS 6 estricto) | Confirmada |
| D2 | Inventario basado en **movimientos** (libro de entradas/salidas), no en un número de stock editable | Propuesta |
| D3 | **Offline-first**: toda escritura va primero a IndexedDB (cola de salida) con IDs UUID generados en el celular, y se sincroniza al volver la conexión | Propuesta |
| D4 | Backend: **Supabase (Postgres + Auth + RLS)** — ver [ARQUITECTURA.md](ARQUITECTURA.md#backend) | **Confirmada (2026-12-20)** |
| D5 | Modelo de datos multi-negocio desde el inicio (`business_id` en cada tabla) para poder distribuirla después sin rehacer la base | Propuesta |
| D6 | Primero PWA; Capacitor después | Propuesta |
| D7 | **Empezar una v2 limpia** en un repo nuevo; la v1 queda congelada y archivada sin cambios | **Confirmada (2026-12-21)** |
| D8 | Repo público **sin licencia por ahora** (todos los derechos reservados); se puede abrir después | **Confirmada (2026-12-21)** |
| D9 | Dos formas de agregar vendedores: **el dueño crea la cuenta** (con clave temporal) o **código de invitación** de un solo uso | **Confirmada (2026-12-22)** |
| D10 | **Permisos por vendedor**, que el dueño añade o quita; el dueño siempre puede todo | **Confirmada (2026-12-22)** |
| D11 | La base se crea por fases: en la Fase 1 solo negocios, tiendas, miembros e invitaciones | **Confirmada (2026-12-22)** |
| D12 | **Todo se cuenta en latas**; la app muestra pacas (24) y sixpacks (6). Se vende por sixpack; lata y paca se pueden activar | **Confirmada (2026-12-23)** |
| D13 | **Costo promedio ponderado** para calcular la ganancia | **Confirmada (2026-12-23)** |
| D14 | Puede haber **varios dueños**: un dueño asciende a un vendedor. Solo quien creó el negocio puede quitarle ese rol a otro dueño | **Confirmada (2026-12-23)** |
| D15 | **Toda venta lleva cliente**: se vende en un conjunto cerrado, a vecinos conocidos. A un desconocido se le pone una seña | **Confirmada (2026-12-24)** |
| D16 | **El dinero es uno solo y compartido** (dueño y socia). No se abre ni se cierra caja: solo entra y sale plata. La caja diaria con apertura y cierre será una **opción que se activa**, apagada al empezar | **Confirmada (2026-12-25)** |
| D17 | **Las compras se pagan con el dinero de las ventas**: registrar una compra resta del efectivo (al proveedor siempre se le paga en efectivo) | **Confirmada (2026-12-25)** |
| D18 | Los datos actuales son **de prueba**. Al terminar el desarrollo, y cuando el dueño lo pida, se limpian las tablas y se empieza de cero (con respaldo antes) | **Confirmada (2026-12-25)** |
| D19 | **Fiado atrasado = 15 días o más** desde el último abono o, si no ha abonado, desde que empezó a deber. Solo es un recordatorio: no bloquea ventas ni le escribe al cliente | **Confirmada (2026-12-25)** |
| D20 | **Los fiados suman en la ganancia cuando se pagan**, no cuando se venden. Cada abono paga primero la deuda más vieja y suma su parte de la ganancia | **Confirmada (2026-12-25)**; el reparto de los abonos lo propuso Claude |
