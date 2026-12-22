# Bitácora — OutOfStock

> Registro de todo lo que se hace en el proyecto: qué se cambió, por qué y qué se decidió.
> Lo más reciente va arriba. Cada entrada indica la fase y el paso del [ROADMAP](ROADMAP.md).

---

## 2026-12-20 — Fase 0: Limpieza y bases

Rama: `fase-0-limpieza` (se une a `main` cuando el dueño la revise y apruebe).

### Decisiones tomadas con el dueño antes de empezar
| Tema | Decisión | Motivo |
|---|---|---|
| Git | Trabajar en la rama `fase-0-limpieza`, un commit por paso | `main` queda intacto si algo sale mal; cada paso se puede revisar aparte |
| Identidad | appId `com.outofstock.app`, nombre **OutOfStock** en todos lados | Hoy había 3 nombres distintos (`io.ionic.starter`, "InventoryApp", "Ionic App"); el appId conviene fijarlo antes de publicar en Play Store |
| Archivos sin uso | Borrarlos | Git guarda el historial; código muerto confunde |
| Funciones de "gran tienda" | Ocultarlas con interruptores en `src/config/features.ts` | Se ocultan sin borrar código y se reactivan cambiando un valor |

### Hallazgos de la revisión
- 5 archivos sin uso: `TopBar.vue`, `utils/formatters.ts` y `utils/validators.ts` (vacíos); `HomePage.vue` y `DashboardPage.vue` (no están en el router).
- `src/.env.development` y `src/.env.production` **no los carga Vite** (Vite busca los `.env` en la raíz del proyecto) y ningún código usa esas variables. Se borra el de desarrollo (está en git); el de producción es un archivo local fuera de git y no se toca. En la Fase 1 se crea `.env.example` en la raíz para Supabase.
- Pinpoint (analítica de AWS) no se usa en el código; solo existe en `amplify/`. Se retira en la Fase 1 junto con todo Amplify.
- 147 llamadas a `console.*` en el código.

### Pasos
<!-- Cada paso se completa abajo a medida que se hace -->

### Paso 0.1 — Documentación base
- Se agregan `CLAUDE.md` (guía para Claude Code) y `docs/` con `VISION.md`, `ARQUITECTURA.md`, `ROADMAP.md` y esta bitácora.
- Antes, en conversaciones del 2026-12-02 al 2026-12-20: se analizó el proyecto, se hicieron dos rondas de preguntas sobre el negocio y se eligió **Supabase** como backend (decisión D4).

### Paso 0.2 — Errores de lint
- `src/components/layout/SideMenu.vue`: se quitó la variable `router` (se creaba pero nunca se usaba) y la función `getStoreTypeIconName`, que solo la usaba una línea de la plantilla que estaba comentada; también se quitaron esa línea comentada y los imports que quedaron sobrando (`useRouter`, `getStoreTypeIcon`).
- Resultado: `npm run lint` y `vue-tsc` sin errores. No cambia nada visible en la app.

### Paso 0.3 — Pruebas unitarias (Vitest)
- **Qué es:** una prueba unitaria es un pequeño programa que llama a una función con datos conocidos y verifica el resultado (ej. "6 cervezas a $3.500 = $21.000"). Si alguien rompe el cálculo, la prueba falla antes de que llegue al negocio.
- Nuevo `vitest.config.ts`, separado de `vite.config.ts` para que las pruebas no carguen el plugin PWA ni la configuración de producción. Usa `jsdom` (un navegador simulado) para poder probar más adelante componentes y stores.
- Se borró `tests/unit/example.spec.ts`: era la prueba de la plantilla de Ionic y buscaba un texto ("Ready to create an app?") en una página que no se usa.
- 20 pruebas nuevas en `tests/unit/models/`:
  - `product.spec.ts`: precio de venta desde costo + margen, margen, ganancia, stock bajo / agotado, formato `$3.500`, validación del formulario de producto.
  - `sale.spec.ts`: subtotal, total con impuesto/descuento, ganancia por item y por venta, pagada vs. con deuda, consecutivo `V-0001`, item desde producto.
- Nuevo comando `npm test` (corre todo una vez); `npm run test:unit` queda en modo vigilancia (se repite al guardar).
- **Errores encontrados al probar casos límite** (no se corrigieron todavía; quedan para decidir con el dueño):
  1. `calculateProfitMargin` con costo $0 devuelve `Infinity` (se rompe el % en pantalla).
  2. `isOutOfStock` con stock negativo (ej. −2) dice "no agotado".
  3. `formatDebt(999.999)` muestra "$1000k" en vez de "$1.0M".
  4. `validateSaleData` se cae (error de JavaScript) si la venta llega sin lista de items, en vez de devolver "Debe agregar al menos un producto".

### Paso 0.4 — Archivos sin uso
- Borrados (se pueden recuperar desde el historial de git si hicieran falta):
  - `src/components/layout/TopBar.vue`, `src/utils/formatters.ts`, `src/utils/validators.ts` — estaban vacíos.
  - `src/views/HomePage.vue` (página de la plantilla de Ionic) y `src/views/DashboardPage.vue` (versión vieja del inicio, reemplazada por `views/tabs/DashboardTabPage.vue`) — ninguna ruta las usaba.
  - `src/.env.development` — Vite no lo leía (busca los `.env` en la raíz) y ningún código usaba sus variables.
- **No se tocó** `src/.env.production`: es un archivo local tuyo que no está en git. Tampoco lo lee Vite; puedes borrarlo cuando quieras.
- Se mantienen por ahora (vacíos, pero el plan de Supabase los reemplaza en la Fase 1): `services/api.ts`, `services/auth.service.ts`, `services/inventory.service.ts`, `stores/inventory.ts`.
- Verificado: tipos, lint y pruebas sin errores.

### Paso 0.5 — Identidad de la app
| Dónde | Antes | Ahora | Para qué sirve |
|---|---|---|---|
| `capacitor.config.ts` → `appId` | `io.ionic.starter` | `com.outofstock.app` | Identificador único en Android/iOS (Play Store). Cambiarlo después de publicar crea "otra app" |
| `vite.config.ts` → manifest PWA `name` / `short_name` | InventoryApp / Inventario | OutOfStock / OutOfStock | Nombre al instalar la PWA y bajo el ícono |
| `vite.config.ts` → manifest `description` | "Gestión integral de inventarios multi-tienda" | "Inventario, ventas, fiados y caja para tu negocio" | Refleja el nuevo enfoque |
| `index.html` → `<title>` y título iOS | Ionic App | OutOfStock | Pestaña del navegador y acceso directo en iPhone |
| `index.html` → `lang` | `en` | `es` | Idioma de la página (traductor automático, lectores de pantalla) |
- Corrección relacionada: la PWA pedía incluir `favicon.ico` y `apple-touch-icon.png`, que no existen en `public/`; ahora incluye `favicon.png`, que sí existe.
- Pendiente para más adelante (no es de esta fase): diseñar un ícono propio; hoy se usan los de `public/icons/`.

### Paso 0.6 — Logs de depuración en producción
- **Problema:** `vite.config.ts` tenía `terserOptions.drop_console` para quitar los `console.log` al compilar, pero nunca funcionó: el proyecto minifica con esbuild (y usa Vite 8, que compila con Rolldown), no con terser. Medido en el build: **65 `console.log` llegaban a producción**, incluidos mensajes internos como "📦 Cargando productos frescos…".
- **Solución:** en `vite.config.ts`, solo al hacer `build`, se marcan `console.log`, `console.info` y `console.debug` como eliminables y se quitan los `debugger`. Se **conservan** `console.warn` y `console.error` (79) a propósito: si algo falla en el celular de un vendedor, esos mensajes son la única pista. En `npm run dev` se siguen viendo todos los logs.
- Resultado medido: 0 `console.log` propios en el build (queda 1 dentro de la librería Ionicons, que no controlamos).
- `src/services/stores.services.ts`: se quitaron 3 `console.log` que imprimían la configuración de AWS al cargar la app, junto con las constantes y el import de `aws-amplify/api` que solo existían para esos logs.
- No se borraron los otros ~140 `console.*` del código: en desarrollo son útiles y en producción ya no salen. Se irán limpiando al reescribir cada módulo en las fases siguientes.
- **Nota técnica:** Vite 8 marca la opción `esbuild` como "deprecated" (en el futuro se reemplaza por `oxc`). Funciona hoy; cuando se actualice Vite habrá que pasarla a la opción equivalente de oxc. El aviso `transformWithEsbuild is deprecated` que aparece al compilar ya existía antes: viene de `@vitejs/plugin-vue` 4, que es viejo para Vite 8 (actualizarlo queda como tarea aparte).

### Paso 0.7 — Interruptores de funciones
- **Qué es:** un "feature flag" es un valor `true`/`false` que decide si una parte de la app se muestra. Así ocultamos lo de "gran tienda" **sin borrar código**: para reactivarlo basta cambiar un valor.
- Nuevo archivo `src/config/features.ts` con dos interruptores, ambos en `false`:
  - `multiStore` (varias tiendas) oculta: el selector "Tienda actual" del Inicio (`DashboardTabPage.vue`), la opción "Mis Tiendas" de Más (`MoreTabPage.vue`) y la ruta `/stores-management`.
  - `staffInvites` (personal por invitación) oculta: la opción "Personal" de Más y la ruta `/staff`.
- `src/router/index.ts`: las rutas tienen ahora `meta.feature`; si la función está apagada, el guardia de navegación manda al Inicio aunque alguien escriba la URL a mano o la tenga guardada.
- **Decisión sobre la marcha:** al principio también se ocultaba el botón "Crear tienda" del menú lateral, pero se revirtió. Ese botón solo aparece cuando **no hay ninguna tienda** (es para crear la primera, no para tener varias) y además todavía no hace nada (solo escribe un log). La creación de la primera tienda se resuelve en la Fase 1: el registro crea el negocio y su tienda automáticamente.
- Con `multiStore` apagado la app usa la primera tienda de la lista (como ya hacía `stores.ts` cuando no había una tienda elegida).
- Verificado: lint, tipos, pruebas y build sin errores. **No se pudo probar en pantalla**: entrar a la app requiere una cuenta real de Cognito. Queda pendiente que el dueño lo revise (ver "Cómo revisar" al final de la fase).

### Paso 0.8 — Verificación final
| Comando | Resultado |
|---|---|
| `npm run lint` | 0 errores (antes: 2) |
| `npm test` | 20 pruebas, todas pasan (antes: 1 prueba desactualizada) |
| `npm run build` (incluye revisión de tipos) | Compila sin errores |

### Resumen de la Fase 0
- 8 commits en la rama `fase-0-limpieza`, uno por paso.
- **No cambia cómo funciona la app**, salvo: nombre "OutOfStock" en el navegador/PWA, y ya no aparecen el selector de tienda, "Mis Tiendas" ni "Personal".

### Cómo revisar
1. `npm run dev`, entrar con tu cuenta y confirmar: en **Inicio** no aparece "Tienda actual"; en **Más** no aparecen "Mis Tiendas" ni "Personal"; la pestaña del navegador dice "OutOfStock".
2. Escribir a mano `http://localhost:5173/staff` → debe llevarte al Inicio.
3. `npm test` → 20 pruebas en verde.
4. Si todo está bien, se une la rama a `main`.

### Pendientes encontrados para discutir (no se tocaron)
1. **Rendimiento — todo el código en un solo archivo de 1,4 MB.** La regla `manualChunks` de `vite.config.ts` manda a `vue-core` cualquier archivo cuya ruta contenga "vue", y **todas las páginas son `.vue`**. Resultado: la carga diferida de páginas del router no sirve y el celular descarga todo de una vez. Con internet inestable esto pesa. Arreglo propuesto: comparar con `node_modules/` en la regla (solo librerías) — cambio pequeño, pero conviene medir antes y después.
2. **Los 4 errores de cálculo** del Paso 0.3 (margen con costo $0, stock negativo, "$1000k", validación de venta sin items). Opción A: corregirlos ya con su prueba; opción B: dejarlos para la Fase 2, donde se reescriben productos y ventas.
3. **`@vitejs/plugin-vue` 4** es viejo para Vite 8 (aviso `transformWithEsbuild is deprecated`). Actualizar a la versión actual.
4. **Datos de navegadores desactualizados** (`caniuse-lite`, aviso de Browserslist al compilar): `npx update-browserslist-db@latest`.
5. `src/.env.production` (archivo local tuyo) no lo usa nadie; puedes borrarlo.

**Decisión del dueño (2026-12-20):** corregir ya los pendientes 1 y 2 (pasos 0.9 y 0.10) e ir subiendo los cambios a GitHub. La rama `fase-0-limpieza` se publicó en GitHub.

### Paso 0.9 — Dividir el código en partes (rendimiento)
- **Problema:** la regla `manualChunks` de `vite.config.ts` usaba `id.includes('vue')`. Todas las páginas son archivos `.vue`, así que **toda la app** terminaba en un solo archivo (`vue-core`, 1,4 MB) que se descargaba al abrir. Las gráficas (`chart.js`) también se descargaban al inicio aunque solo se usan en Finanzas.
- **Qué se probó** (medido con el build de producción; "gzip" es lo que realmente viaja por internet):

| Variante | Archivos al abrir | Carga inicial | Comprimido (gzip) |
|---|---|---|---|
| Antes | 5 | 1.780 KB | 440 KB |
| A: sin `manualChunks` (todo automático) | 19 | 1.432 KB | 343 KB |
| **B: agrupar solo librerías por nombre** ✅ | **4** | **1.435 KB** | **341 KB** |

- **Elegida B:** misma reducción que A (−22 % de lo que se descarga) pero con 4 archivos en vez de 19 al abrir (menos peticiones, mejor con internet inestable) y nombres fijos para las librerías (`ionic`, `vue-core`, `charts`, `aws`), que el navegador guarda en caché entre versiones.
- Ahora cada página está en su propio archivo y se descarga al entrar a ella; `charts` solo se descarga al abrir Finanzas.
- **Probado en el navegador** (`vite preview`): login y registro cargan sin errores en consola, y se ve que cada página baja su propio archivo al navegar.
- Lo que queda pesado: `ionic` (1,2 MB) es la librería de componentes de Ionic. Reducirla es otra investigación (ver pendientes). `aws` (137 KB) desaparece en la Fase 1.
- Archivo local nuevo `.claude/launch.json` (configuración para que Claude levante `dev`/`preview`); está excluido de git en `.git/info/exclude`, no se sube.

### Paso 0.10 — Corregir los 4 errores de cálculo
- **Método:** primero se escribió una prueba por cada error y se comprobó que **fallaba** (4 fallas, por exactamente los motivos esperados); después se corrigió el código y se comprobó que pasa. Así la prueba demuestra el error y queda vigilando que no vuelva.

| # | Función | Antes | Ahora | Dónde se nota en la app |
|---|---|---|---|---|
| 1 | `calculateProfitMargin` (Product.ts) | Costo $0 → `Infinity` | Devuelve 0 % | Formulario de producto: ya no muestra "Infinity%" |
| 2 | `isOutOfStock` (Product.ts) | Stock −2 → "no agotado" | `stock <= 0` es agotado | Inventario: el producto pasa de "stock bajo" a "agotado" (rojo). Importante cuando se venda sin internet desde dos celulares |
| 3 | `formatDebt` (Client.ts) | $999.999 → "$1000k" | "$1.0M" (desde $999.500) | Cartera de fiados |
| 4 | `validateSaleData` (Sale.ts) | Sin lista de items → error de JavaScript | Devuelve "Debe agregar al menos un producto" | Formulario de venta |

- Nuevo archivo de pruebas `tests/unit/models/client.spec.ts` (formato de deuda, deuda activa, cliente frecuente, id de cliente) y 5 pruebas más en producto y venta. Total: **33 pruebas**, todas pasan.
- Decisión menor tomada por Claude (se puede cambiar): con costo $0 el margen se muestra como 0 % (no hay margen calculable). Al reescribir productos en la Fase 2 se puede mostrar "—" en su lugar.

### Otros hallazgos de esta sesión (para más adelante)
- `ionic` pesa 1,2 MB (librería de componentes); investigar si se puede reducir.
- (Resueltos en el Paso 0.11: ortografía de la UI, plugin de Vue y datos de navegadores.)

### Paso 0.11 — Dependencias al día y ortografía
**Decisión del dueño:** hacer el 0.11 antes de unir la rama a `main`.

**a) Dependencias de compilación**
- Al intentar actualizar `@vitejs/plugin-vue`, npm se negó: había **tres** paquetes que no declaraban soporte para Vite 8 y solo funcionaban porque npm había sido forzado antes a ignorar los avisos.

| Paquete | Antes | Ahora | Por qué |
|---|---|---|---|
| `@vitejs/plugin-vue` (compila los `.vue`) | 4.6.2 (pide Vite 4–5) | 6.1.2 | Soporta Vite 8; quita el aviso `transformWithEsbuild is deprecated` |
| `vite-plugin-pwa` (genera la PWA y el service worker) | 1.2.0 (pide Vite ≤7) | 2.0.0 | Única versión con soporte oficial de Vite 8 |
| `@vitejs/plugin-legacy` | 5.x (pide Vite 5) | **eliminado** | No se usaba: solo aparecía en una configuración vieja comentada al inicio de `vite.config.ts` (también se borró ese bloque) |

- Antes de instalar se revisaron las notas de versión: ambas versiones nuevas piden Node 20.19 o superior (aquí: Node 24 ✅); `plugin-vue` 6 solo cambió opciones que no usamos; `vite-plugin-pwa` 2.0 no lista cambios en las opciones que usamos. Se verificó que el service worker se sigue generando.
- Ahora `npm install` funciona **sin forzar** y sin conflictos.
- Datos de navegadores (`caniuse-lite`) actualizados con `npx update-browserslist-db@latest`: "No target browser changes" (la app sigue soportando los mismos navegadores). Ya no sale el aviso al compilar.
- Queda en `package.json` la dependencia `terser`, que no se usa (se minifica con esbuild). Inofensiva; se puede quitar más adelante.

**b) Ortografía de la interfaz** — se revisaron con un script todos los textos visibles de las plantillas y los mensajes (toasts, alertas, errores). 23 correcciones en 7 archivos:

| Pantalla | Corrección |
|---|---|
| Login | "Out Of Stock" → "OutOfStock" (×2), "Gestion" → "Gestión" |
| Registro | "Unete Out Of Stock" → "Únete a OutOfStock", "invetario" → "inventario", "Correo electronico" → "electrónico", "constraseña" → "contraseña", "Iniciar Seión" → "Iniciar sesión", ejemplo "tu@rmail.com" → "tu@email.com" |
| Confirmar email | "Revisa tu Eamil" → "Revisa tu email", "codigo/Codigo" → "código" (×9, incluidos los mensajes de error), "confirmacion valido" → "confirmación válido", "Error inesperado, Intenta" → "Error inesperado. Intenta" |
| Olvidé contraseña | "Enviar Codigo" → "Enviar código" |
| Inventario | "codigo de barras" → "código de barras", "prodcuto(s)" → "producto(s)" |
| Formulario de tienda | "Proximamente diponible" → "Próximamente disponible", "Elimar Tienda" → "Eliminar Tienda" |
| Mensajes de cuenta (`stores/auth.ts`) | "Regsitro exitoso" → "Registro exitoso", "exitosamente, Ya puedes" → "exitosamente. Ya puedes" |

- No se tocaron comentarios del código ni nombres internos (ej. la clase CSS `subtittle`), solo lo que ve el usuario.
- **Probado en el navegador** (build de producción): login y registro muestran los textos corregidos, sin errores en consola.
- **Detalle observado:** al abrir la versión nueva, el navegador primero mostró la versión vieja guardada por el service worker de la PWA, que se actualiza en segundo plano. En el celular pasará igual: después de publicar una versión nueva, puede hacer falta cerrar y abrir la app una vez para verla.

### 2026-12-21 — Diagnóstico: no se puede iniciar sesión ni registrarse
- **Síntoma (reportado por el dueño):** al revisar la Fase 0, el login falla y crear un usuario da error.
- **¿Lo causó la Fase 0?** No. Entre `main` y la rama, la lógica de `stores/auth.ts` y de las páginas de login/registro no cambió (solo textos), y `src/aws-exports.d.js` (la configuración de Cognito) tampoco.
- **Causa encontrada:** el *user pool* de Cognito configurado (`us-east-1_UJ6agNnkc`) **ya no existe en AWS**. Prueba: su dirección pública de configuración (`/.well-known/openid-configuration` y `/.well-known/jwks.json`) responde 404, exactamente igual que un ID inventado (`us-east-1_XXXXXXXXX`); un pool existente responde 200 con su configuración. Posibles motivos: se borraron los recursos de Amplify/AWS, se eliminó el entorno de Amplify, o un problema con la cuenta de AWS.
- **Error adicional que lo escondía (existía desde antes):** `stores/auth.ts` revisa `error.code`, pero Amplify v6 pone el tipo de error en `error.name`. Por eso la app siempre mostraba el mensaje genérico y nunca el motivo real. Se corrige al rehacer el login (Fase 1).
- No se intentó iniciar sesión ni crear cuentas contra AWS desde Claude; el diagnóstico se hizo solo con las direcciones públicas del pool.

### 2026-12-21 — Decisión: empezar una v2 desde cero
- **Decisión del dueño:** en vez de seguir rehaciendo este proyecto por dentro, crear uno nuevo y limpio (**OutOfStock-v2**), con el **mismo stack** (Ionic + Vue + TypeScript + Pinia) y Supabase, **reutilizando a propósito** lo útil de la v1.
- **Motivo:** casi todo lo que hay debajo de las pantallas (~6.300 líneas de stores, servicios y modelos) se iba a reemplazar igual (Supabase, stock por movimientos, presentaciones, modo sin internet), y convivir semanas con mezclas Amplify/Supabase y mock/real genera errores confusos como el del login.
- **Plan acordado (pendiente de ejecutar):**
  - **A.** Unir `fase-0-limpieza` a `main` y etiquetar `v1-final`.
  - **B.** Mover todo a `D:\Projects\OutOfStock\OutOfStock-v1\` y crear `D:\Projects\OutOfStock\OutOfStock-v2\` (antes, cerrar VS Code y terminales que usen la carpeta).
  - **C.** GitHub (lo hace el dueño, con guía): renombrar este repositorio a `OutOfStock-v1`, cambiar su descripción y archivarlo; crear `OutOfStock-v2` vacío (se recomienda público, por el portafolio).
  - **D.** Fase 0 de la v2: proyecto nuevo con versiones actuales sin Amplify, lint, Vitest, TypeScript estricto, PWA, estructura `models/ db/ sync/ services/ stores/ views/`, GitHub Actions (lint + pruebas + build automáticos), docs adaptados de la v1, `CLAUDE.md`, `README.md`, `.env.example`.
  - **E.** Crear el proyecto en Supabase con una guía paso a paso (inicio de la Fase 1).
  - **Extra:** borrar los recursos de AWS que queden (DynamoDB, Pinpoint, identity pool), definir la licencia y preparar un README con capturas.
- **Qué se reutiliza de la v1:** `docs/` (actualizados), las funciones de `models/` con sus pruebas, el tema visual (`theme/variables.css`), la idea de `cache.service.ts`, la configuración de la PWA y las pantallas como referencia de diseño.

### Estado al cierre de la Fase 0
- Rama `fase-0-limpieza`, todo subido a GitHub. `npm run lint` 0 errores · `npm test` 33/33 · `npm run build` sin avisos de dependencias.
- Falta: revisión del dueño ("Cómo revisar", arriba) y unir a `main`.
