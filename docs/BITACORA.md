# Bitácora — OutOfStock v2

> Registro de cada paso: qué cambió, por qué y qué se decidió. Lo más reciente va arriba.
> El historial completo de la v1 (incluida su Fase 0 de limpieza) está en [v1/BITACORA.md](v1/BITACORA.md).

---

## 2026-12-26 — Clientes y abonos sin internet

**Por qué:** ya hay deudores reales y sin señal solo se podía vender: ni ver cuánto debe alguien ni recibirle un abono.

**Qué se hizo** (rama `fase-6-abonos-sin-internet`, versión 0.5.0, **con migración**)
- Clientes, la ficha y cuánto deben se ven sin internet, con un aviso de qué hora son los datos. Inicio también.
- Abonos y fiados se guardan en el celular y suben solos, en orden con las ventas.
- Si al subir el abono es mayor que la deuda, sale un aviso para revisar la cuenta, reintentar o borrar.
- Migración `20261230000000_abonos_sin_internet`: `register_customer_movement` recibe hace cuántos segundos fue (`p_seconds_ago`), como las ventas. No cambia datos, y la versión anterior de la app sigue funcionando.

**Decisiones:** los abonos usan el mismo almacén del celular que las ventas (`sales`), sin cambiar su estructura, para no arriesgar ventas sin subir. Siguen necesitando internet: crear o editar un cliente suelto, anular y ver el historial completo.

**Límite conocido:** si dos celulares anotan el mismo abono parcial, entran los dos, porque la app no puede saber que es el mismo pago. Se corrige anulando uno.

**Cómo se comprobó:** 11 pruebas nuevas y un recorrido simulado con la red cortada y dos celulares cobrando la misma deuda. Falta en celulares reales.

---

## 2026-12-26 — La tienda ya es real

El dueño cargó sus productos, clientes y deudores de verdad, revisó la app e hizo el respaldo `2026-12-26_1213`. La versión 0.4.0 está publicada.

**Desde hoy los datos de la nube no son de prueba.** No se borran ni se prueban cosas sobre ellos; las pruebas van en la copia simulada. Antes de cada migración, `npm run respaldo`.

---

## 2026-12-26 — Diseño, parte 4: entrada, formularios y detalles

**Qué se hizo** (rama `diseno-3-formularios`, versión 0.4.0, sin cambios en la base)
- Entrada, crear cuenta y contraseña: franja azul con el nombre "Out Of Stock" (separado, sin frase debajo, como pidió el dueño) y el formulario en una tarjeta.
- `ChoiceButtons.vue`: botones con icono para escoger (efectivo o transferencia, dañadas o consumo, negocio o código). Vender usa el mismo.
- Registrar compra: una tarjeta por cerveza que se abre al tocarla. El total y Guardar quedan fijos abajo.
- Abono y fiado: arriba lo que debe, y "Paga todo" con el valor.
- Producto, venta, compras y vendedores: tarjetas e iconos. Las confirmaciones llevan un chulo verde.

**Decisión:** se oculta el permiso "Abrir y cerrar su caja", porque esa función no existe y el interruptor no hacía nada. En la base sigue reservado. "Ajustar stock, mermas y conteo" ahora dice "Corregir cantidades y sacar dañadas".

**Cómo se comprobó:** pruebas, lint, tipos y compilación, y un recorrido simulado guardando un abono, una corrección, una compra y una venta fiada. Falta en celulares reales.

---

## 2026-12-26 — Diseño, parte 3: Clientes, Dinero y Ganancias

**Qué se hizo** (rama `diseno-2-cuentas`, versión 0.3.0, sin cambios en la base)
- Clientes: tarjeta con lo que deben y cuántos van atrasados; cada cliente con su inicial. En su ficha, botones con icono y llamar con un toque.
- Dinero: total arriba, separado en efectivo y transferencias, y un icono por tipo de movimiento.
- Ganancias: barra de "te quedó / te costó", gráfica por día (semana) o por semana (mes), y "Qué te deja más" con una barra por cerveza.
- Ventas: icono según la forma de pago.

**Decisión:** el mes va en semanas (1-7, 8-14…) y no en 31 barras, que en un celular no se pueden leer ni tocar.

**Cómo se comprobó:** 2 pruebas nuevas y un recorrido simulado, claro y oscuro; las sumas por día y por semana dan el total.

---

## 2026-12-26 — Diseño, parte 2: Vender, Stock y Configuración

**Por qué:** el dueño vio la parte 1 y no se parecía a la muestra: sin datos faltaban la gráfica y las tarjetas, y Vender no tenía menú.

**Qué se hizo** (misma rama, versión 0.2.0, sin cambios en la base)
- Inicio siempre muestra la gráfica y las tarjetas, aunque estén en cero.
- Vender: menú abajo, tarjetas con icono y formas de pago con icono.
- Inventario ("Stock" en el menú): barra por cerveza, comparada con la que más hay, y botón de registrar compra.
- Más, por grupos: Cuentas, Negocio y App. Abajo sale la versión.
- **Configuración**: nombre del negocio (solo dueño), apariencia clara u oscura, cambiar contraseña, versión y buscar actualización.

**Decisión:** la venta a medias se guarda en `stores/saleDraft.ts`. Así el menú en Vender no la borra. Se limpia al guardar, con "Vaciar esta venta" o si entra otra persona. No sobrevive a cerrar la app.

**Cómo se comprobó:** 1 prueba nueva y un recorrido simulado, vacío y con datos, claro y oscuro. Falta en celulares reales.

---

## 2026-12-26 — Diseño, parte 1: azul, menú e Inicio

**Qué se hizo** (rama `diseno-1-inicio`, migración `20261229000000_ganancias_por_dia.sql`)
- Menú fijo abajo: Inicio, Vender, Inventario, Clientes y Más. Cada quien ve solo lo que puede usar.
- Inicio: botón de nueva venta, lo ganado hoy, gráfica de 7 días, cuánto deben y qué se está acabando.
- Pantalla **Más**: Ganancias, Dinero, Ventas, Registrar compra, Vendedores y salir de la cuenta.
- Color azul `#185fa5` elegido por el dueño, también en modo oscuro.

**Decisiones**
- El menú no salía en Vender, para no perder una venta a medias (cambió en la parte 2).
- `profit_by_day` trae los 7 días en una consulta y usa `profit_report`, para no repetir las reglas de la ganancia.
- La gráfica es propia, sin librerías: la app no pesa más. Al tocar una barra se lee su cifra.

**Cómo se comprobó:** 3 pruebas nuevas y un recorrido en el navegador con datos simulados: claro, oscuro, dueña y vendedora. Falta en celulares reales.

---

## 2026-12-26 — Limpieza de los datos de prueba

- El dueño pidió borrar todo, también las cuentas. Primero se hizo y comprobó un respaldo.
- Se ensayó sobre una copia en memoria. El borrado tenía un seguro: si los datos no eran los del respaldo, no borraba nada.
- Se comprobó en la nube: 0 filas en todo. Las tablas y las reglas de seguridad siguen igual.

---

## 2026-12-25 — Fase 5, parte 2: resumen de hoy y Excel

**Qué se hizo** (rama `fase-5-resumen-y-excel`, sin cambios en la base)
- Inicio muestra "Hoy ganaste…" y cuánto pagaron, a quien puede ver Ganancias. Si no hay movimiento o no hay internet, no sale.
- Ventas → **Descargar para Excel**: las ventas del mes que se escoja, una fila por producto.

**Decisiones del archivo**
- Separado por punto y coma, con coma decimal y tildes, como lo abre Excel en español.
- La rebaja se reparte entre los productos y la suma es exacta. Lo anulado sale marcado y con total 0.
- Un nombre que empiece por `=`, `+`, `-` o `@` se guarda como texto, para que Excel no lo ejecute como fórmula.
- Se piden de a 500 ventas, porque la base entrega máximo 1000 filas.

**Cómo se comprobó:** 5 pruebas nuevas y un recorrido en el navegador, revisando el contenido del archivo. Falta abrirlo en un Excel real y descargarlo desde los celulares.

---

## 2026-12-25 — Fase 5, parte 1: Ganancias

**Qué se hizo** (rama `fase-5-ganancias`, migración `20261228000000_ganancias.sql`)
- Pantalla **Ganancias** por día, semana o mes, con flechas para ver fechas anteriores.
- Dice cuánto se ganó, cuánto pagaron, cuánto costó, cuánto deben y qué dejó cada producto.

**Decisiones**
- Los fiados suman cuando se pagan (D20). Un abono parcial suma la parte que le toca, empezando por lo más viejo.
- Lo cobrado sin costo conocido no suma, para no inflar la ganancia. Se corrige solo al registrar la compra.

**Cómo se comprobó:** 11 pruebas de la base, 3 de fechas y totales, y un recorrido en el navegador con datos simulados.

---

## 2026-12-25 — Fase 4, parte 2: alerta de fiados

**Qué se hizo** (rama `fase-4-alerta-fiados`, migración `20261227000000_fiados_atrasados.sql`)
- Aviso en Inicio cuando alguien lleva 15 días o más sin abonar. Al tocarlo se abren los que deben, con los atrasados primero.
- En Clientes y en la ficha dice "No paga hace 20 días".
- La base calcula desde cuándo no paga (`owing_since`), sin contar lo anulado. Los 15 días están en `OVERDUE_DAYS` (`src/models/Customer.ts`).

**Error encontrado en el navegador:** el aviso no salía, porque Ionic solo ejecuta `onIonViewWillEnter` en la página y no en sus componentes. La carga quedó en `HomePage.vue`.

**Límite:** sin internet el aviso no se actualiza.

---

## 2026-12-25 — Fase 4, parte 1: Dinero

**Qué se hizo** (rama `fase-4-dinero`, migración `20261226000000_dinero.sql`)
- Pantalla **Dinero**: cuánto debería haber en efectivo y en transferencias, y qué entró y salió.
- **Sacar plata** y **Meter plata**, con motivo obligatorio. Se pueden anular.
- Las compras restan solas del efectivo; los fiados suman cuando los pagan.

**Decisiones**
- El saldo se calcula de lo ya registrado, así no se puede descuadrar de las ventas.
- La ven el dueño y quien tenga el permiso de reportes, porque muestra lo que costó cada compra.
- Necesita internet. Las ventas por subir se avisan y cuentan al llegar.

**Cómo se comprobó:** 8 pruebas nuevas de la base y un recorrido en el navegador con datos simulados.

---

## 2026-12-25 — Respaldo de la base

- `npm run respaldo` copia los datos y comprueba que se puedan restaurar. Guía en [RESPALDO.md](RESPALDO.md).
- `supabase db dump` necesita Docker, que no está instalado. Se usa `pg_dump` directamente, con el acceso temporal que da la sesión de Supabase: no hay que escribir la contraseña de la base.
- La copia queda fuera del proyecto, porque el repositorio es público.
- El dueño hizo el primer respaldo real; se cargó sin errores en una base vacía.

**Decisiones para la Fase 4:** dinero compartido sin caja formal, caja diaria opcional y compras pagadas con las ventas (D16 a D18 en VISION.md).

---

## 2026-12-25 — Fase 3, parte 2: vender sin internet

**Qué se hizo** (rama `fase-3-sin-internet`, sin cambios en la base)
- La venta se guarda en el celular y se sube sola. Ya no hay que esperar la señal.
- Productos, precios y clientes quedan en el celular, con lo pendiente ya descontado.
- Avisos en Inicio, Vender y Ventas: cuántas faltan por subir, y cuáles rechazó la base y por qué.
- Salir con ventas pendientes pide confirmación.
- Dependencias: `idb` y, solo para pruebas, `fake-indexeddb`.

**Error encontrado por las pruebas:** si el primer intento era sin señal, no se volvía a intentar hasta reabrir la app.

**Cómo se comprobó:** pruebas de la cola y dos celulares simulados (perfiles separados de Edge, con la red cortada). Vendieron a la vez, uno reabrió la app sin señal y, al volver la red, subió todo y la deuda cuadró.

**Límites**
- Si dos celulares sin señal crean al mismo cliente nuevo, quedan dos fichas.
- La primera vez hay que abrir Vender con internet, para guardar la copia.
- Borrar los datos del navegador, o desinstalar la app, borra las ventas que no hayan subido.

---

## 2026-12-24 — Fase 3, parte 1: Vender (con internet)

**Qué se hizo** (rama `fase-3-ventas`)
- Pantalla Vender: qué se lleva, quién compra y cómo paga. Calcula las vueltas y recibe un abono si es fiado.
- El cliente se busca por nombre y, si es nuevo, se crea con la venta.
- Lista de ventas, detalle y anulación.
- Migración `20261225000000_ventas.sql`. El modelo `Sale.ts` de la v1 se reemplazó.

**Decisiones (confirmadas por el dueño)**
- Un solo medio de pago por venta. Si paga una parte, es fiado con abono.
- Sin existencias avisa, pero deja vender.
- Solo el dueño hace rebajas.
- Quien vende puede buscar clientes, pero ver lo que deben sigue pidiendo el permiso de fiado.
- El fiado de una venta se anula anulando la venta. Si el cliente ya abonó después, primero se anula ese abono.

**Si se corta la conexión al guardar**, la pantalla se bloquea y pide guardar otra vez: así no se cambia una venta que quizá ya quedó. No se duplica.

**Cómo se comprobó:** pruebas de base, de lógica y recorrido en navegador como dueña y como vendedora, con la migración real sobre una base en memoria.

La migración ya está aplicada en la nube y los tipos se regeneraron desde ella.

**Falta:** la parte 2 (vender sin internet).

---

## 2026-12-24 — Pantallas más sencillas

**Por qué:** la Fase 2 se publicó y el dueño la encontró enredada al probarla.

**Qué cambió** (rama `simplificar-inventario`, sin cambios en la base)
- **Inventario:** solo la lista con cantidad y precio, y el botón de nuevo producto.
- **Nuevo producto:** nombre, precio y cuántos hay. Esa cantidad se guarda como primer conteo. Presentaciones y aviso pasan a "Más opciones".
- **Producto:** "Corregir cantidad" y "Editar". Dañadas, consumo e historial pasan a "Ver más".
- Las existencias se dicen en sixpacks y latas; las pacas solo aparecen al comprar.
- Se quitó el aviso de conteo semanal.
- Las compras anteriores se abren desde "Registrar compra".
- **Clientes:** lista general con el filtro "Deben".

**Decisión para la Fase 3:** toda venta lleva cliente, y el cliente se crea al vender. Los botones "Nuevo cliente" y "Anotar fiado" quedan para deudas de antes de usar la app.

---

## 2026-12-24 — Fase 2: inventario, clientes y fiados

**Qué se hizo** (rama `fase-2-inventario`)
- Inventario: productos con presentaciones, existencias, avisos e historial.
- Compras por paca o sixpack, con costo promedio y ganancia. Se puede anular una mal registrada.
- Conteo, latas dañadas y consumo.
- Clientes con fiados y abonos. Estaba en la Fase 4; se adelantó porque el dueño lo pidió.
- Un dueño puede convertir a un vendedor en dueño.
- El inicio muestra solo lo que cada persona puede usar.
- Se reemplazaron los modelos `Product` y `Client` de la v1.

**Decisiones**
- Se cuenta en latas. Las compras son por paca de 24 y la venta por sixpack.
- La socia entra como vendedora; se puede ascender después. Solo quien creó el negocio puede quitarle el rol a otro dueño, para que nadie lo saque de su negocio.
- Un abono no puede ser mayor que la deuda.

**Errores encontrados al probar**
- Se podía poner a la venta una presentación sin precio.
- Anular una compra después de contar restaba dos veces. Ahora manda el conteo.
- Un abono anulado aparecía como último abono.

**Cómo se comprobó:** 127 pruebas y recorrido en navegador, a tamaño de celular, con la migración y las reglas reales sobre una base en memoria. Se cortó la respuesta de una compra a propósito y no se duplicó.

**Límites por ahora**
- Todavía no hay ventas: las existencias solo bajan con conteos, daños o consumo, y un fiado anotado a mano no descuenta latas.
- El inventario y los fiados necesitan internet.

La migración ya está aplicada en la nube y `database.types.ts` se regeneró desde ella. Sin iniciar sesión, la base niega la lectura de las tablas nuevas.

---

## 2026-12-23 — Fase 1: app publicada

- La Fase 1 está en `main` y la app en https://outofstock.jnamx03.workers.dev. Cada cambio que llega a `main` se publica solo.
- La primera revisión en GitHub falló porque una prueba dependía de `.env.local`. Ahora las pruebas usan valores falsos y nunca tocan la base real.
- El dueño configuró Cloudflare y las direcciones de retorno en Supabase (se conserva `localhost:5173` para desarrollar).
- El proyecto de Supabase pasó a la cuenta principal del dueño. La dirección y las llaves no cambiaron.

**Cómo se comprobó:** en un navegador con perfil vacío: cumple los requisitos para instalarse, guarda sus 51 archivos y abre sin internet. **Falta** instalarla en un celular.

**A futuro:** el dueño quiere un servidor propio. Supabase se puede instalar ahí; primero se usaría para guardar copias de la base.

---

## 2026-12-22 — Fase 1: preparar la publicación

**Decisión:** publicar en Cloudflare (Workers, solo archivos estáticos). Es gratis y sin límite de visitas para este tipo de app, y publica solo lo que llega a `main`. Se descartó Netlify porque su plan gratis tiene un tope mensual y cada publicación gasta parte de él.

**Qué se hizo**
- `wrangler.jsonc`: qué carpeta publicar y que las rutas las resuelva la app.
- `public/_headers`: cabeceras de seguridad (por ejemplo, que otra página no pueda mostrar la app adentro).
- Si faltan los datos de Supabase en Cloudflare, la publicación falla en vez de subir una app que no abre.
- Si se publica una versión nueva con la app abierta, se recarga sola al pedir una página que ya no existe.

- Ícono propio: una canasta con tres botellas, elegida por el dueño entre cuatro opciones. Reemplaza el logo de Ionic, que medía 64×64 y no servía para instalar.

**Cómo se comprobó:** sirviendo la app compilada con el simulador local de Cloudflare.

**Probado por el dueño:** la pantalla de vendedores en el proyecto real, sin problemas reportados.

---

## 2026-12-22 — Fase 1: vendedores

**Qué se hizo**
- Pantalla "Vendedores" (solo el dueño): lista, ficha con un interruptor por permiso, desactivar y reactivar.
- Agregar vendedor: crear su cuenta con clave temporal, o generar un código. Ambos se pueden compartir o copiar.
- "Olvidó su clave": el dueño le pone otra temporal.
- Función del servidor `sellers`, que comprueba que quien la llama sea el dueño.
- El vendedor debe cambiar la clave temporal al entrar.
- 26 pruebas nuevas (100 en total).

**Cómo se comprobó:** en el navegador, a tamaño de celular, con la función real corriendo contra un Supabase simulado: crear, correo repetido, permisos, fallo al guardar, desactivar, reactivar, clave temporal, código, y un vendedor intentando crear cuentas. **Falta** probarla con un vendedor en el proyecto real.

**Despliegue:** hecho por el dueño con `functions deploy sellers --use-api`. El primer intento dio 403 porque la terminal tenía la sesión de otra cuenta de Supabase. La función publicada responde y rechaza con 401 las llamadas sin sesión.

**Decisiones**
- La clave temporal se muestra una sola vez; si se pierde, se genera otra.
- Cada permiso se guarda al tocar su interruptor; si falla, vuelve a su lugar.
- No se cambia la clave de alguien que también está en otro negocio: el dueño podría entrar a ese otro negocio.

**Pendiente:** los mensajes para compartir llevan la dirección actual de la app. Mientras no esté publicada, es `localhost` y solo sirve en la PC de desarrollo.

---

## 2026-12-22 — Fase 1: registro, login y sesión

**Qué se hizo**
- Cliente de Supabase, con los tipos generados desde la base real (`database.types.ts`).
- Pantallas: iniciar sesión, crear cuenta, recuperar y cambiar contraseña, bienvenida (crear negocio o usar código) e inicio provisional.
- Sesión guardada: la app abre sin internet, incluso con la sesión vencida, y la renueva al volver la conexión.
- Páginas protegidas según la sesión. Si el dueño desactiva a un vendedor, la app lo saca al volver a consultar; si lo reactiva, entra solo.
- Errores en español, sin mensajes técnicos.
- 26 pruebas nuevas (74 en total).

**Cómo se comprobó:** en el navegador, a tamaño de celular, contra un Supabase simulado en memoria: registro, enlace de confirmación, clave incorrecta, recuperar clave, código malo y bueno, desactivar, reactivar, sin conexión y enlace vencido. Después, el dueño hizo el registro real en su proyecto de Supabase y funcionó. Recuperar la clave y los códigos aún no se han probado en el proyecto real.

**Decisiones**
- Enlaces con flujo `implicit` y no `pkce`: el correo suele abrirse en otro navegador, y `pkce` solo funciona en el mismo.
- "Salir" cierra solo ese celular y funciona sin internet.
- Un vendedor desactivado solo puede volver con un código o si el dueño lo reactiva.

**Pendiente:** el servicio de correo incluido en Supabase es solo para pruebas (2 correos por hora, y solo a miembros del equipo del proyecto); para los vendedores hará falta un correo propio (SMTP).

---

## 2026-12-22 — Fase 1: proyecto Supabase, tablas base y permisos

Rama `fase-1-supabase`.

**Qué se hizo**
- El dueño creó el proyecto `OutOfStock-v2` en Supabase (plan gratis), en una cuenta aparte porque la suya ya tenía los 2 proyectos activos que permite el plan. Se evaluó Neon: queda como plan B. Conexión comprobada con la llave pública.
- Primera migración: `businesses`, `stores`, `members` e `invitations`, con RLS en todas.
- Tres operaciones: `create_business` (negocio + tienda + dueño, todo o nada), `create_invitation` y `redeem_invitation`.
- 15 pruebas nuevas en `tests/db/`: corren la migración real en un Postgres en memoria (PGlite) e intentan saltarse las reglas. No necesitan Docker ni internet, y también corren en GitHub Actions. Se rompieron tres reglas a propósito y las pruebas lo detectaron.

**Decisiones**
- Vendedores: cuenta creada por el dueño **y** código de invitación (D9).
- Permisos por vendedor, editables por el dueño (D10). Lista en ARQUITECTURA.md.
- El código sirve una vez y vence a los 2 días.
- El negocio se crea con una función que llama la app, no con un disparo automático al registrarse: así un vendedor con código no termina con un negocio propio, y los errores se pueden mostrar.
- Los costos irán en tablas aparte, porque RLS protege filas y no columnas.
- No se conectó Supabase con GitHub: las migraciones se suben con la CLI.

**Aplicada en la nube**
- El dueño corrió `npx supabase@latest db push --remote`. El primer intento falló sin cambiar nada: la CLI 3 apunta a una base local si no se le pasa `--remote`.
- Comprobado desde afuera con la llave pública y sin sesión: las 4 tablas y las 3 funciones existen y responden "permission denied".
- Región del proyecto: `us-west-2` (Oregón). No es la más cercana, pero la app guarda primero en el celular, así que no frena las ventas. Cambiarla exige crear otro proyecto.

**Por defecto:** un vendedor nuevo no puede fiar; el dueño le añade `sales.credit`.

---

## 2026-12-21 — Fase 0: esqueleto de la v2

**Qué se hizo**
- Proyecto nuevo, sin nada de AWS: Ionic 9.1, Vue 3.5, vue-router 5, Pinia 4, Vite 8.4 (Rolldown), `vite-plugin-pwa` 2, Vitest 5, ESLint 10, TypeScript 6.0, `vue-tsc` 3. Node 24.
- TypeScript estricto en dos configuraciones: `tsconfig.app.json` (app + pruebas) y `tsconfig.node.json` (archivos de configuración). Además de `strict`, se activó `noUncheckedIndexedAccess` (obliga a revisar si un elemento de una lista existe antes de usarlo) y `noUnusedLocals/Parameters`.
- ESLint en formato nuevo (`eslint.config.js`) con las reglas de Vue + TypeScript.
- PWA: manifiesto en español; el service worker guarda la app para abrir sin internet. **No** se cachean llamadas al backend: los datos offline los manejará la app en IndexedDB (Fase 3).
- Build: se quitan `console.log/info/debug` en producción y se conservan `warn/error`. En Vite 8 la opción vieja (`esbuild.pure`) ya no existe en los tipos; ahora es `build.rolldownOptions.treeshake.manualPureFunctions`. Verificado: 0 `console.log` en `dist/`.
- Archivos: solo se agrupa el núcleo de Vue (`vue-core`). Ionic se deja que se divida solo, porque agruparlo en un archivo subía la carga inicial (~280 → ~261 KB comprimidos al no agruparlo).
- Una página temporal (`HomePage.vue`) para comprobar que todo funciona; se reemplaza en la Fase 1.
- Carpetas `db/`, `sync/`, `services/`, `stores/`, `components/` con una nota de qué irá en cada una.
- GitHub Actions (`.github/workflows/ci.yml`): en cada push a `main` y en cada pull request corre lint, chequeo de tipos, pruebas y build.
- Documentos: VISION, ARQUITECTURA y ROADMAP adaptados a la v2; los de la v1 copiados tal cual en `docs/v1/` como historial (la bitácora de la Fase 0 de la v1 no está en GitHub, solo aquí y en la rama local).

**Qué se reutilizó de la v1** (de la rama local `fase-0-limpieza`)
- `src/models/` Product, Sale, Client + sus 33 pruebas. Dos ajustes para el TypeScript más estricto: `createSaleItemFromProduct` ya no recibe `any` sino `Pick<Product, ...>`, y `generateSaleNumber` revisa que el número exista antes de usarlo.
- Tema de colores (`src/theme/variables.css`), `index.html` en español, favicon e íconos.
- Configuración de PWA y de división del build.

**Decisiones**
- **TypeScript 6.0 y no 7.** TS 7 (la versión reescrita en Go) ya salió, pero las reglas de lint para TypeScript (`typescript-eslint`) todavía solo soportan hasta 6.0. Se sube cuando lo soporten.
- **Capacitor (app nativa) no se instala todavía**: primero PWA (D6). Se agrega cuando haga falta escáner o impresora.
- **Sin licencia por ahora** (D8): el código se puede ver pero no reutilizar sin permiso.
- Variable de la llave pública: `VITE_SUPABASE_PUBLISHABLE_KEY` (Supabase ahora la llama *publishable key*; antes *anon key*).

**Pendientes / avisos**
- Los íconos `icon-192.png` e `icon-512.png` miden en realidad 64×64 (igual que en la v1). Para que Android ofrezca instalar la app bien hacen falta íconos reales. Queda en el ROADMAP.
- `npm audit` muestra 4 avisos moderados en `glob`/`minimatch`, dependencias de `workbox-build` (usado por `vite-plugin-pwa`). Solo corren **al compilar**, no van dentro de la app; la "solución" automática bajaría `vite-plugin-pwa` a una versión vieja. Se revisa cuando salga una versión nueva de Workbox.

**Cómo revisar**
```powershell
npm install
npm run lint
npm run typecheck
npm test
npm run build
npm run preview   # abrir http://localhost:4173
```

---

## 2026-12-21 — Cierre de la v1

**Contexto:** el login de la v1 dejó de funcionar porque el *user pool* de AWS Cognito ya no existe. Como casi todo lo que hay bajo las pantallas se iba a reemplazar de todos modos (datos de prueba, Amplify), se decidió empezar una v2 limpia en un repo nuevo (D7).

**Qué se hizo**
- El dueño pidió que el repo de la v1 quedara **exactamente como estaba**: la rama `fase-0-limpieza` **no** se unió a `main`.
- Etiqueta `v1-final` en el último commit de `main` (`6d86303`).
- La rama `fase-0-limpieza` se borró de GitHub (su pull request #1 se cerró sin unirse); sigue en la copia local de la v1 con sus 14 commits.
- Carpetas: `D:\Projects\OutOfStock\OutOfStock-v1\` (la v1, en `main`) y `D:\Projects\OutOfStock\OutOfStock-v2\` (este proyecto).
- GitHub: el repo se renombró a `JNAMx03/OutOfStock-v1`, con descripción "Versión 1 (congelada)", y se **archivó** (solo lectura). Se creó `JNAMx03/OutOfStock-v2` (público).
