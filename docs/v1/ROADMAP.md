# Roadmap — OutOfStock

> Fases para pasar de prototipo con datos de prueba a herramienta real del negocio, y luego a producto.
> Marcar `[x]` al completar. Ver [VISION.md](VISION.md), [ARQUITECTURA.md](ARQUITECTURA.md) y [BITACORA.md](BITACORA.md) (qué se hizo y por qué).
>
> Forma de trabajo: cada fase empieza discutiendo sus pasos y decisiones con el dueño; cada paso es un commit y queda registrado en la bitácora.

## Fase 0 — Limpieza y bases *(rama `fase-0-limpieza`, detalle en [BITACORA.md](BITACORA.md))*
- [x] Confirmar decisión de backend (D4 en VISION.md) → Supabase
- [x] 0.1 Documentación base: `CLAUDE.md`, `docs/` y bitácora
- [x] 0.2 Corregir los 2 errores de lint en `SideMenu.vue`
- [x] 0.3 Configurar Vitest y escribir los primeros tests de `models/` (precios, márgenes, ventas)
- [x] 0.4 Borrar archivos sin uso (3 vacíos, 2 páginas viejas, `.env` que Vite no carga)
- [x] 0.5 Identidad: appId `com.outofstock.app` y nombre OutOfStock
- [x] 0.6 Logs: no enviar `console.log` a producción; corregir `drop_console`
- [x] 0.7 Interruptores de funciones (`src/config/features.ts`): ocultar multi-tienda e invitaciones
- [x] 0.8 Verificación final: lint, tipos, tests y build sin errores
- [x] 0.9 Dividir el build por página (carga inicial 440 → 341 KB comprimido)
- [x] 0.10 Corregir 4 errores de cálculo, con pruebas (33 pruebas en total)
- [x] 0.11 Actualizar `@vitejs/plugin-vue` 6 y `vite-plugin-pwa` 2 (soporte Vite 8), quitar `plugin-legacy`, datos de navegadores; corregir ortografía de la UI (23 textos)
- [ ] Revisión del dueño y unir la rama a `main`

## Fase 1 — Backend, cuentas y roles *(1–2 semanas)*
- [ ] Crear proyecto en Supabase y `.env.local` con URL + anon key
- [ ] Migraciones SQL del esquema en `supabase/migrations/` (ver modelo en ARQUITECTURA.md)
- [ ] Políticas RLS por `business_id` y rol
- [ ] Login/registro con Supabase Auth; el registro crea el negocio y lo deja como `owner`
- [ ] Retirar Amplify (eliminar recursos en AWS —incluido Pinpoint—, dependencias y carpeta `amplify/`)
- [ ] `.env.example` en la raíz con las variables de Supabase
- [ ] El dueño crea cuentas de vendedor
- [ ] Rol real leído del backend (quitar el `owner` fijo)
- [ ] Respaldo automático de la base

## Fase 2 — Inventario con presentaciones *(1–2 semanas)*
- [ ] Producto base + presentaciones (Unidad, Six, Canasta, Paca) con factor de conversión y precio
- [ ] Registrar compra al proveedor por canasta/paca → entra en unidades
- [ ] Ajustes, mermas y conteo físico (la diferencia se guarda como movimiento)
- [ ] Stock calculado de movimientos; alerta de stock bajo
- [ ] Historial de movimientos por producto

## Fase 3 — Venta rápida offline *(2 semanas)*
- [ ] Pantalla de venta tipo POS: cuadrícula de productos/presentaciones, + / −, total grande
- [ ] Cliente opcional; obligatorio solo si el pago es fiado
- [ ] Métodos de pago: efectivo (con cambio), transferencia, fiado
- [ ] Outbox en IndexedDB + sincronización automática + indicador "pendientes por sincronizar"
- [ ] Anulación de venta con movimiento inverso
- [ ] Probar: 2 celulares vendiendo en modo avión y luego sincronizando

## Fase 4 — Fiados y caja *(1–2 semanas)*
- [ ] Clientes como entidad real (crear, buscar, editar)
- [ ] Saldo por cliente, abonos, historial; alerta de fiados vencidos
- [ ] Abrir caja con base; cerrar contando efectivo; esperado vs. contado; diferencia
- [ ] Cierre separado por efectivo / transferencia y por vendedor

## Fase 5 — Ganancias y reportes *(1 semana)*
- [ ] Ventas, costo y utilidad por día / semana / mes
- [ ] Productos más vendidos y de mayor margen
- [ ] Resumen diario para el dueño (pantalla de inicio)
- [ ] Exportar a CSV

## Fase 6 — Uso real *(2–4 semanas)*
- [ ] Usar la app en el negocio todos los días
- [ ] Anotar fallas y fricciones en una lista y corregir
- [ ] Medir: tiempo por venta, diferencias de caja, diferencias en conteos

## Fase 7 — Producto *(futuro)*
- [ ] Registro autoservicio de otros negocios (multi-negocio ya soportado por el modelo)
- [ ] Reactivar multi-tienda y transferencias entre tiendas
- [ ] App nativa con Capacitor (escáner de código de barras, impresora de recibos)
- [ ] Envases retornables, proveedores, cuentas por pagar
- [ ] Facturación electrónica si la normativa local lo exige
- [ ] Landing page, planes, soporte
- [ ] Portafolio: README con capturas, demo, diagrama de arquitectura, CI con tests
