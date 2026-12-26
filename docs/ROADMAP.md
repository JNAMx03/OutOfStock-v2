# Roadmap — OutOfStock v2

> Fases para pasar de esqueleto a herramienta real del negocio, y luego a producto.
> Marcar `[x]` al completar. Ver [VISION.md](VISION.md), [ARQUITECTURA.md](ARQUITECTURA.md) y [BITACORA.md](BITACORA.md) (qué se hizo y por qué).
> La Fase 0 de la v1 (limpieza) está en [v1/ROADMAP.md](v1/ROADMAP.md).
>
> Forma de trabajo: cada fase empieza discutiendo sus pasos y decisiones con el dueño; cada paso es un commit y queda registrado en la bitácora. Desde la Fase 1, una rama por fase.

## Fase 0 — Esqueleto *(directo en `main`, repo nuevo)*
- [x] Cerrar la v1: etiqueta `v1-final`, repo renombrado a `OutOfStock-v1` y archivado, carpetas separadas
- [x] Proyecto nuevo: Ionic 9 + Vue 3.5 + Pinia 4 + TS 6 estricto + Vite 8 + PWA, sin AWS
- [x] Calidad: ESLint 10, `vue-tsc`, Vitest 5; modelos de la v1 con sus 33 pruebas
- [x] Documentos adaptados a la v2, `CLAUDE.md`, README, `.env.example`
- [x] GitHub Actions: lint + pruebas + build en cada push y pull request
- [x] Íconos reales de la app: una canasta con botellas (original en `public/icons/icon.svg`)

## Fase 1 — Supabase, cuentas y roles *(1–2 semanas)*
- [x] Crear proyecto en Supabase (guía paso a paso) y `.env.local`
- [x] Cliente único `src/services/supabase.ts`
- [x] Migración SQL: negocios, tiendas, miembros con permisos e invitaciones
- [x] Políticas RLS por `business_id`, rol y permiso, con pruebas
- [x] Aplicar la migración en la nube (`supabase db push --remote`)
- [x] Login / registro / recuperar contraseña con Supabase Auth; el registro crea el negocio y deja al usuario como `owner`
- [x] Guard de rutas por sesión y negocio (rol y permisos leídos de `members`)
- [x] Configurar las direcciones de retorno en Supabase y probar el registro real
- [ ] Correo propio (SMTP) para que los vendedores reciban sus enlaces
- [x] El dueño crea cuentas de vendedor (función del servidor `sellers`) y les pone claves temporales
- [x] Código de invitación: generarlo, compartirlo, cancelarlo y usarlo
- [x] Pantalla de vendedores: añadir o quitar permisos, desactivar
- [x] Desplegar la función `sellers`
- [x] Probar la función con un vendedor en el proyecto real
- [x] Configuración para publicar en Cloudflare (`wrangler.jsonc`)
- [x] Unir la fase a `main` y publicar en https://outofstock.jnamx03.workers.dev
- [ ] Instalar la app en un celular y probarla
- [x] Comando de respaldo con comprobación: `npm run respaldo` (ver [RESPALDO.md](RESPALDO.md))
- [ ] Borrar los recursos de AWS que quedaron de la v1 (DynamoDB, Pinpoint, identity pool)

## Fase 2 — Inventario, clientes y fiados *(rama `fase-2-inventario`)*
- [x] Tablas y reglas de seguridad: productos, movimientos, compras, costos aparte, clientes y fiados
- [x] Producto con presentaciones (Lata, Sixpack, Paca) con unidades y precio
- [x] Registrar compra por paca o sixpack; anular una mal registrada
- [x] Conteo físico, latas dañadas y consumo
- [x] Existencias calculadas de movimientos; aviso de poco inventario
- [x] Costo promedio y ganancia por presentación
- [x] Historial de movimientos por producto
- [x] Clientes, fiados y abonos (adelantado de la Fase 4)
- [x] Convertir a un vendedor en dueño
- [x] Aplicar la migración en la nube y regenerar `database.types.ts`
- [x] Unir a `main` y publicar
- [x] Simplificar pantallas tras la primera prueba del dueño (inventario, producto, clientes)
- [ ] Probar en el celular
- [x] Primer respaldo hecho y comprobado (2026-12-25)
- [x] Limpiar los datos de prueba, con respaldo antes (2026-12-26, también las cuentas)

## Fase 3 — Venta rápida offline *(2 semanas)*
- [x] Pantalla Vender: productos con + / −, total siempre a la vista
- [x] Cliente **obligatorio** en toda venta: se busca por nombre y, si es nuevo, se crea ahí mismo. A un desconocido se le pone una seña
- [x] Una venta fiada anota sola la deuda en `customer_movements`
- [x] Métodos de pago: efectivo (con vueltas), transferencia, fiado (con abono en el momento)
- [x] Rebaja, solo para el dueño
- [x] Lista de ventas y detalle
- [x] Aplicar la migración `20261225000000_ventas`, regenerar tipos y publicar
- [x] Outbox en IndexedDB + sincronización automática + indicador "pendientes por sincronizar"
- [x] Anulación de venta con movimiento inverso
- [x] Probar con 2 celulares simulados, sin red y luego sincronizando
- [ ] Probar con 2 celulares reales en modo avión

## Fase 4 — Fiados y caja *(1–2 semanas)*
- [x] Clientes, saldos, abonos e historial (hecho en la Fase 2)
- [x] Alerta de fiados: 15 días o más sin abonar
- [x] **Dinero**: cuánto debe haber en efectivo y en transferencias (ventas + abonos + lo que se mete − compras − lo que se saca)
- [x] Anotar plata que se saca o se mete, con motivo
- [x] Las compras restan del efectivo
- [ ] Opción para activar la caja diaria (apagada): abrir con base, cerrar contando, diferencia

## Fase 5 — Ganancias y reportes *(1 semana)*
- [x] Ganancias por día / semana / mes: cobrado, costo y utilidad
- [x] Cuánto se vendió y cuánto dejó cada producto
- [x] Resumen de hoy en la pantalla de inicio
- [x] Descargar las ventas de un mes para Excel (CSV)

## Diseño — más claro y más bonito *(antes del uso real)*
- [x] Parte 1: color azul, menú fijo abajo, Inicio con gráfica de 7 días, Más y Configuración
- [x] Parte 2: Vender e Inventario
- [x] Parte 3: Clientes, Dinero y Ganancias (y Ventas con iconos)
- [x] Parte 4: entrada, formularios y detalles

## Fase 6 — Uso real *(2–4 semanas)*
- [x] Publicar la PWA (hecho en la Fase 1)
- [x] Cargar la tienda real (productos, clientes y deudas) y hacer el primer respaldo
- [x] Clientes, abonos y fiados sin internet
- [ ] Aplicar la migración `20261230000000_abonos_sin_internet`, comparar tipos y publicar
- [ ] Instalarla en los celulares del negocio
- [ ] Usar la app en el negocio todos los días
- [ ] Anotar fallas y fricciones en una lista y corregir
- [ ] Medir: tiempo por venta, diferencias de caja, diferencias en conteos

## Fase 7 — Producto *(futuro)*
- [ ] Registro autoservicio de otros negocios (multi-negocio ya soportado por el modelo)
- [ ] Varias tiendas y transferencias entre tiendas
- [ ] App nativa con Capacitor (escáner de código de barras, impresora de recibos)
- [ ] Envases retornables, proveedores, cuentas por pagar
- [ ] Facturación electrónica si la normativa local lo exige
- [ ] Landing page, planes, soporte; decidir licencia
- [ ] Portafolio: README con capturas, demo, diagrama de arquitectura
