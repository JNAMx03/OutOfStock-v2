# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

OutOfStock v2: inventory / fast sales / credit ("fiados") / daily cash app for the owner's small beer shop (owner + 1–3 sellers, counter sales, phones with unstable internet). Built with **Ionic 9 + Vue 3.5 (`<script setup>`) + TypeScript 6 (strict) + Pinia 4 + Vite 8**, shipped as a PWA. Backend is **Supabase** (Postgres + Auth + RLS), being built in Fase 1; schema lives in `supabase/migrations/`. v1 (Amplify, mock data) is archived at `JNAMx03/OutOfStock-v1` and in the sibling folder `../OutOfStock-v1` — reference only, never modify it.

Code comments, UI text, docs and commit messages are in **Spanish** — keep that convention.

**Read `docs/` before planning work:** [VISION.md](docs/VISION.md) (purpose, MVP, decisions D1–D11), [ARQUITECTURA.md](docs/ARQUITECTURA.md) (current state, target offline-first ledger architecture, data model, Supabase plan), [ROADMAP.md](docs/ROADMAP.md) (phases with checkboxes — tick them as work lands), [BITACORA.md](docs/BITACORA.md) (change log, newest on top: add an entry for every step — what changed, why, decisions). `docs/v1/` is frozen history; don't edit it.

**Work style the owner asked for:** ask and discuss decisions before acting; explain every step clearly in Spanish; one commit per roadmap step; a branch per phase from Fase 1 on; keep the docs updated. Prefer simple, offline-safe solutions over "big store" features.

## Commands

```powershell
npm run dev          # Vite dev server, port 5173, reachable from LAN
npm run build        # vue-tsc -b, then vite build -> dist/
npm run preview      # serve the production build (port 4173)
npm run typecheck    # vue-tsc -b only
npm run lint         # eslint . (flat config: eslint.config.js)
npm run respaldo     # backup of the cloud DB to ~/Respaldos OutOfStock, needs pg_dump 17 (docs/RESPALDO.md)
npm test             # vitest run (tests/unit + tests/db + tests/functions)
npm run test:watch   # vitest watch; one file: npx vitest run tests/unit/models/sale.spec.ts
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests and build on every push to `main` and every PR.

## Architecture

Target (see ARQUITECTURA.md): offline-first. Every write (sale, purchase, adjustment, payment, cash close) is a new record with a client-generated UUID, stored first in IndexedDB (outbox) and synced with idempotent upserts. **Stock = sum of `stock_movements`**, never an editable number. Every table carries `business_id`.

Folders: `src/models/` pure types + functions (with tests) · `src/db/` IndexedDB (pending sales, payments and debts + catalog copy) · `src/sync/` uploads them · `src/services/` the only code that talks to Supabase (Fase 1) · `src/stores/` Pinia setup stores (read from db/, write via outbox) · `src/views/`, `src/components/`, `src/router/`, `src/theme/`.

Everything is counted in units (cans); six-packs and cases are `presentations`.

Notes:
- Path alias `@` → `src/` (in vite.config.ts, vitest.config.ts and tsconfig.app.json).
- TS is strict with `noUncheckedIndexedAccess` and `verbatimModuleSyntax` (use `import type` for types).
- Vitest has its own `vitest.config.ts` — don't add a `test` block to `vite.config.ts`.
- DB access rules: RLS on every table, explicit GRANTs (new tables are not auto-exposed), helpers in the unexposed `private` schema (`es_miembro`, `es_dueno`, `tiene_permiso`). Seller permissions are a list in `members.permissions`; costs must live in separate tables because RLS is per row.
- Every sale has a customer. `register_sale` creates the customer if new, moves stock and writes the debt atomically; it takes seconds elapsed (not a clock time) so late offline sales respect later counts. Old prices are accepted and recorded next to `list_price`.
- Sales always go through `src/stores/outbox.ts` (IndexedDB first, then upload); never call `registerSale` or `registerEntry` from a view. Payments and debts (`registerEntry`) go through the same outbox. Sales, payments, debts and viewing customers work offline; everything else needs internet. Read products/customers for those screens from `src/stores/catalog.ts`, which already includes pending items. `isRejected()` in `models/errors.ts` decides retry vs. show-to-user.
- Money is derived, never stored: `private.dinero` unions paid sales, payments, purchases (always cash) and `money_movements`; read through `money_balance`/`money_entries` (`reports.view`). No cash open/close (D16).
- Profit is recognized when money is collected (D20): `profit_report` matches payments to the oldest debts and counts that share of revenue and cost.
- Navigation: `useMenu.ts` decides what each member sees in `BottomNav` and in `/mas`. A `SubPage` without `back` is a section and shows the bottom menu; go to sections with router direction `root`. The half-made sale lives in `stores/saleDraft.ts` so changing section keeps it. Colors live in `src/theme/variables.css`; dark mode is the `ion-palette-dark` class set by `useTheme.ts`. Bump `version` in package.json on visible releases (shown in Más).
- Choosing between 2–3 options uses `ChoiceButtons.vue` (icons in `src/theme/icons.ts`); form fields go inside `.panel.fields`.
- UI must stay very simple: few visible options, the rest behind "Ver más" / "Más opciones".
- Stock, purchases, sales and customer ledger are written only through SQL functions (`register_*`, `void_*`, `save_product`), idempotent by client-generated id. Never update or delete movements; a count is authoritative over anything before it.
- **The cloud data is REAL since 2026-12-26** (real customers and debts): never wipe or test against it; the owner runs `npm run respaldo` before every migration.
- `tests/db/` runs the real migrations in PGlite; add tests there for every new table. Never edit an applied migration — add a new one. The owner runs `supabase login/link/db push --remote` (CLI v3 targets the local stack without `--remote`).
- Session: `src/stores/session.ts` (cached in localStorage so the app opens offline) + `src/router/access.ts` (who enters which page; routes default to `member`). Use `session.can('permission')` to show/hide UI. Regenerate `src/services/database.types.ts` after each migration.
- Edge Function `supabase/functions/sellers/` (Deno): rules in `logic.ts` (tested in `tests/functions/`), wiring in `index.ts`. It is the only code using the secret key. The owner deploys with `npx supabase@latest functions deploy sellers --use-api`.
- `onIonViewWillEnter` only fires in the routed page component, never in child components: load data in the page and pass it down.
- Ionic pages must keep one stable root element (no `v-if`/`v-else` between two page roots).
- Pages are lazy-loaded via `() => import(...)` in the router so each gets its own chunk.
- Production build strips `console.log/info/debug` via `build.rolldownOptions.treeshake.manualPureFunctions`; `console.warn/error` are kept.
- The service worker caches only the app shell; don't add Workbox runtime caching for Supabase — offline data belongs in IndexedDB.
- Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (gitignored; template in `.env.example`). Never put the Supabase secret/service_role key in the app, the repo or chat.
- Hosting: Cloudflare Workers static assets (`wrangler.jsonc`), auto-deployed from `main`; the `VITE_*` values are build variables in the Cloudflare dashboard.
- Pinned on purpose: TypeScript `~6.0` (typescript-eslint doesn't support TS 7 yet).
