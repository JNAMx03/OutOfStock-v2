# OutOfStock

App para un negocio pequeño (venta de cerveza): **inventario, venta rápida, fiados, caja diaria y ganancias**. Pensada para celulares con internet inestable: funciona sin conexión y sincroniza después.

> **Estado:** v2 en construcción — Fase 0 (esqueleto) lista. Ver el [roadmap](docs/ROADMAP.md).
> La versión anterior está archivada en [OutOfStock-v1](https://github.com/JNAMx03/OutOfStock-v1).

## Qué hará

- Venta de mostrador en pocos toques, **sin internet**.
- Inventario exacto: se compra por canasta/paca y se vende por unidad o paquete, con conversión automática.
- Fiados: clientes con saldo y abonos.
- Caja diaria: abrir con base, cerrar contando, ver la diferencia.
- Ganancias por día / semana / mes.
- Roles: dueño y vendedor.

## Stack

Ionic 9 · Vue 3 · TypeScript (estricto) · Pinia · Vite 8 · PWA · Vitest · Supabase (Postgres + Auth + RLS, desde la Fase 1).

Arquitectura offline-first con libro de movimientos: ver [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Correr el proyecto

Requiere Node 24 o superior.

```powershell
npm install
npm run dev          # http://localhost:5173
npm test             # pruebas
npm run lint         # calidad de código
npm run build        # versión de producción en dist/
```

Para conectar Supabase (Fase 1) copia `.env.example` como `.env.local` y llena los valores.

## Documentación

- [Visión](docs/VISION.md) — para qué es, qué entra en el MVP, decisiones.
- [Arquitectura](docs/ARQUITECTURA.md) — cómo está hecho y hacia dónde va.
- [Roadmap](docs/ROADMAP.md) — fases y pasos.
- [Bitácora](docs/BITACORA.md) — qué se hizo en cada paso y por qué.

## Licencia

© 2026 JNAMx03. Todos los derechos reservados. El código es visible con fines de portafolio, pero no se permite copiarlo, modificarlo ni distribuirlo sin permiso.
