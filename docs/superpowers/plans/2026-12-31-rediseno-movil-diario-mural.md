# Rediseño móvil "Diario mural" — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pasar universopunzadas.com a un tema oscuro "Diario mural" mobile-first,
con cada gráfico rehecho en una forma que funcione en 320 px y con todas las
facetas de filtro accesibles desde un cajón táctil.

**Architecture:** Se cambian los *valores* de los tokens de `global.css`
(manteniendo los nombres) a la variante oscura ya verificada; se añaden cinco
primitivas de corcho en `src/components/corcho/`; cada gráfico denso pasa de
"una columna por episodio" a "una unidad por agrupación de temporada" (8), y el
grafo de fuerza se sustituye por navegación componente a componente con esas
mismas primitivas. Nada de esto toca el pipeline de datos ni las rutas.

**Tech Stack:** Astro 7, React 19 (islas), nanostores, Observable Plot,
TanStack Table + Virtual, Vitest (nuevo), Playwright (nuevo).

**Spec:** `docs/superpowers/specs/2026-12-31-rediseno-movil-diario-mural-design.md`

## Global Constraints

- Tema único **oscuro**. Fondo `oklch(15% 0.020 15)` / `#130808`. No hay
  conmutador de tema en esta fase.
- Los **nombres** de los tokens CSS no cambian (`--color-fondo`,
  `--color-acento`, `--color-cat-N`, `--color-tono-*`, `--color-secuencial-N`);
  cambian solo sus valores.
- Categóricos: **4 + otros**. `#b63132` · `#d86a82` · `#9b3876` · `#b170bb` +
  gris rosado. No se añade un quinto: el par vino↔magenta cae a ΔE 7,2.
- Rampa secuencial en oscuro va **de oscuro a claro** (`#3A2022` → `#FFA3AB`).
- El tono se codifica por **luminosidad + forma** (`.punto-tono`: relleno /
  anillo / medio relleno). Nunca por matiz, nunca solo por color.
- Breakpoint móvil: **640px**, el de `src/lib/movil.ts`. Una sola fuente.
- Toda agregación por temporada tiene **8 grupos** (1–6 + Especiales + Glosas).
- El lettering de `public/images/marca/*.svg` **no se re-exporta**: va sobre una
  etiqueta de papel claro clavada.
- Anchuras de validación: **320 / 375 / 640 / 1440**. Ninguna página puede tener
  scroll horizontal en ninguna de ellas.
- No se añaden las facetas `tono` ni `soporte`.
- Cada gráfico conserva su tabla gemela.

## Review Focus

- **Etiquetas largas** (`"Laura C. Vela y Carlota Visier"`, títulos de obra de 80
  caracteres) desbordando fichas y etiquetas de fila a 320 px → deben envolver o
  truncarse, nunca empujar la página. Test en Tareas 3 y 5.
- **Filtro sin resultados**: una faceta que deja 0 menciones → la `Franja` y la
  `Matriz` deben mostrar un estado vacío explícito, no un gráfico de altura 0.
  Test en Tarea 6.
- **Autoría sin identificar** — en el dato actual la etiqueta es `"sin
  determinar"` (301 menciones), el **segundo** "autor" más frecuente, por
  delante de Ernaux; `"desconocido"` (227) venía de `plan-web-graficos.md` y ya
  no existe en el índice →
  no puede aparecer como persona en el ranking ni en una ficha. Test en Tarea 6.
- **Menciones sin `inicio_s`** → el Pulso y la Regleta deben omitirlas, no
  pintarlas en el minuto 0. Test en Tarea 8.
- **`rangoMinutos` inválido desde la URL** (`?min=90&max=10`, valores negativos,
  no numéricos) → se ignora o se normaliza, nunca devuelve basura ni rompe.
  Test en Tarea 8.

---

### Task 1: Arnés de tests

**Files:**
- Modify: `web/package.json` (scripts + devDependencies)
- Create: `web/vitest.config.ts`
- Create: `web/playwright.config.ts`
- Create: `web/tests/unit/humo.test.ts`
- Create: `web/tests/e2e/humo.spec.ts`

**Interfaces:**
- Produces: `npm test` (vitest, unitarios) y `npm run test:e2e` (Playwright
  contra `astro preview`). Todas las tareas siguientes usan estos dos comandos.

- [ ] **Step 1: Instalar vitest y Playwright como devDependencies**

```bash
cd web && npm i -D vitest @playwright/test && npx playwright install chromium
```

- [ ] **Step 2: Escribir los dos tests de humo**

`tests/unit/humo.test.ts`:
```ts
import { expect, test } from "vitest";
test("el arnés unitario corre", () => { expect(1 + 1).toBe(2); });
```

`tests/e2e/humo.spec.ts`:
```ts
import { expect, test } from "@playwright/test";
test("la portada responde", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
});
```

- [ ] **Step 3: Configurar ambos arneses**

`vitest.config.ts`: entorno `node`, `include: ["tests/unit/**/*.test.ts"]`.
`playwright.config.ts`: `webServer` que corra `npm run build && npm run preview`
en el puerto 4321, `testDir: "tests/e2e"`, y los cuatro viewports como proyectos
(`320x640`, `375x812`, `640x900`, `1440x900`).
Añadir a `package.json`: `"test": "vitest run"`, `"test:e2e": "playwright test"`.

- [ ] **Step 4: Verificar que ambos pasan**

Run: `npm test && npm run test:e2e`
Expected: PASS en los dos.

- [ ] **Step 5: Commit**

```bash
git add web/package.json web/package-lock.json web/vitest.config.ts web/playwright.config.ts web/tests
git commit -m "test: añadir arnés de vitest y Playwright"
```

---

### Task 2: Paleta oscura

**Files:**
- Modify: `web/src/styles/global.css:50-120` (bloque `:root` y el comentario que
  documenta el tema único claro)
- Create: `web/src/lib/paleta.ts`
- Test: `web/tests/unit/paleta.test.ts`

**Interfaces:**
- Produces, en `src/lib/paleta.ts`: `TOKENS: Record<string, string>` (nombre de
  token → hex), `contraste(a: string, b: string): number` (ratio WCAG),
  `deltaEOklab(a: string, b: string): number` y
  `luminosidadOklab(hex: string): number`. Las tareas siguientes leen los
  colores desde CSS, no desde aquí; este módulo existe para que los tests
  puedan comprobar las invariantes.

- [ ] **Step 1: Escribir el test que fija las invariantes verificadas**

`tests/unit/paleta.test.ts` — nombres y aserciones exactas:
```ts
test("texto sobre fondo cumple AAA", () => {
  expect(contraste(TOKENS["--color-texto"], TOKENS["--color-fondo"])).toBeGreaterThanOrEqual(7);
});
test("texto tenue sobre fondo cumple AAA", () => { /* >= 7 */ });
test("acento sobre fondo cumple AA", () => { /* >= 4.5 */ });
test("los 4 categóricos se separan por encima del umbral de confusión", () => {
  // todos los pares de cat-1..cat-4: deltaEOklab >= 0.10
});
test("la rampa secuencial es monótona creciente en luminosidad", () => {
  // L(sec-1) < L(sec-2) < ... < L(sec-5)
});
test("no hay un quinto categórico definido", () => {
  expect(TOKENS["--color-cat-5"]).toBeUndefined();
});
test("el violeta de interfaz no se confunde con el rojo de acento", () => {
  expect(deltaEOklab(TOKENS["--color-interfaz"], TOKENS["--color-acento"]))
    .toBeGreaterThanOrEqual(0.15);
});
```

- [ ] **Step 2: Ejecutar y verificar que falla**

Run: `npm test -- paleta`
Expected: FAIL, `src/lib/paleta.ts` no existe.

- [ ] **Step 3: Implementar `src/lib/paleta.ts`**

`TOKENS` se parsea desde `global.css` en tiempo de test (leer el archivo y
extraer los pares `--token: valor`) para que el test falle si alguien cambia el
CSS y no el plan. `contraste` es la fórmula WCAG de luminancia relativa;
`deltaEOklab` es la distancia euclídea en Oklab (sRGB → lineal → LMS → Oklab).

- [ ] **Step 4: Aplicar los valores oscuros en `global.css`**

Sustituir los valores de `--color-fondo`, `--color-superficie`,
`--color-superficie-alta`, `--color-borde`, `--color-texto`,
`--color-texto-tenue`, `--color-acento` y `--color-secuencial-1..5` por los de
la spec §"Paleta — tema oscuro". Sustituir `--color-cat-1..6` por los cuatro
nuevos y **borrar `--color-cat-5` y `--color-cat-6`**. Re-escalonar
`--color-tono-*` a la banda oscura conservando el orden de luminosidad
(entusiasta más claro → crítico más oscuro) y dejando `.punto-tono` intacta.
Añadir `--color-interfaz`, el violeta de cromo (estado activo, foco, botón
primario): fuera de la codificación de datos y nunca usado en un gráfico.
Reescribir el comentario que documenta "un solo tema, claro" para que documente
la decisión nueva y por qué la marca va sobre etiqueta de papel.

- [ ] **Step 5: Verificar**

Run: `npm test -- paleta && npm run build`
Expected: PASS y build sin errores.

- [ ] **Step 6: Commit**

```bash
git add web/src/styles/global.css web/src/lib/paleta.ts web/tests/unit/paleta.test.ts
git commit -m "feat: pasar la paleta al tema oscuro con 4 categóricos verificados"
```

---

### Task 3: Primitivas de corcho y portada

**Files:**
- Create: `web/src/components/corcho/EtiquetaMarca.astro`
- Create: `web/src/components/corcho/FichaCorcho.tsx`
- Create: `web/src/components/corcho/Cordel.tsx`
- Create: `web/src/components/corcho/Sello.tsx`
- Create: `web/src/components/corcho/corcho.css`
- Modify: `web/src/pages/index.astro`, `web/src/layouts/Base.astro`
- Test: `web/tests/e2e/portada.spec.ts`

**Interfaces:**
- Produces:
  - `FichaCorcho({ titulo, meta, cita?, href?, giro?: number })` — ficha de papel
    girada con chincheta roja.
  - `Cordel({ orientacion?: "vertical" | "horizontal" })` — hilo rojo conector.
  - `Sello({ texto })` — etiqueta rotada, por defecto "nuevo".
  - `EtiquetaMarca` (Astro) — envuelve un `marca/*.svg` en el parche de papel
    claro; prop `src` y `alt`.

- [ ] **Step 1: Escribir el test de portada**

`tests/e2e/portada.spec.ts`:
```ts
test("la portada abre con T6 y Las Glosas", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/temporada 6/i)).toBeVisible();
  await expect(page.getByText(/glosas/i)).toBeVisible();
});
test("no hay scroll horizontal", async ({ page }) => {
  await page.goto("/");
  const desborda = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(desborda).toBe(false);
});
test("un título largo no desborda su ficha", async ({ page }) => {
  // inyectar una FichaCorcho con un título de 80 caracteres y comprobar
  // que su scrollWidth <= clientWidth del contenedor
});
test("el wordmark se lee sobre la etiqueta de papel", async ({ page }) => {
  await expect(page.locator(".etiqueta-marca img")).toBeVisible();
});
```

- [ ] **Step 2: Ejecutar y verificar que falla**

Run: `npm run test:e2e -- portada`
Expected: FAIL, la portada todavía es la antigua.

- [ ] **Step 3: Implementar las cuatro primitivas y `corcho.css`**

El giro por ficha sale de `giro` (grados, por defecto alternando ±1). El texto
usa `overflow-wrap: anywhere` y `hyphens: auto`; nada de `white-space: nowrap`
en títulos. `EtiquetaMarca` pinta un rectángulo `--color-superficie` claro con
chincheta, y dentro el `<img>` del SVG sin filtros.

- [ ] **Step 4: Reconstruir `index.astro` con el corcho**

Fichas de los episodios más recientes de T6 y de Las Glosas con `Cordel` hacia
las obras que citan, `Sello` en las de T6, y debajo la miniatura del mapa que
enlaza a `/explorar`.

- [ ] **Step 5: Verificar**

Run: `npm run test:e2e -- portada`
Expected: PASS en los cuatro viewports.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/corcho web/src/pages/index.astro web/src/layouts/Base.astro web/tests/e2e/portada.spec.ts
git commit -m "feat: portada como corcho con T6 y Las Glosas en primer plano"
```

---

### Task 4: Cajón de filtros

**Files:**
- Create: `web/src/components/corcho/CajonFiltros.tsx`
- Modify: `web/src/components/BarraFiltros.tsx`
- Test: `web/tests/unit/filtros.test.ts`, `web/tests/e2e/cajon.spec.ts`

**Interfaces:**
- Consumes: `filtro$`, `actualizarFiltro`, `filtrarIndices` de `src/lib/store.ts`.
- Produces: `contarFacetasActivas(f: Filtro): number` exportada desde
  `src/lib/store.ts`; `CajonFiltros({ abierto, onCerrar })`.

- [ ] **Step 1: Escribir los tests**

`tests/unit/filtros.test.ts`:
```ts
test("cuenta una faceta por cada campo con valores", () => {
  expect(contarFacetasActivas({ ...vacio, temporada: [6], tipo: ["libro"] })).toBe(2);
});
test("un array vacío no cuenta", () => { /* 0 */ });
test("la búsqueda de texto no cuenta como faceta", () => { /* q: "barthes" -> 0 */ });
```

`tests/e2e/cajon.spec.ts`:
```ts
test("en móvil el cajón se abre y se cierra", async ({ page }) => { /* 320px */ });
test("los chips activos siguen visibles con el cajón cerrado", async ({ page }) => {});
test("el cajón se cierra con Escape y devuelve el foco al botón", async ({ page }) => {});
test("en escritorio no hay botón de cajón", async ({ page }) => { /* 1440px */ });
```

- [ ] **Step 2: Ejecutar y verificar que fallan**

Run: `npm test -- filtros && npm run test:e2e -- cajon`
Expected: FAIL en ambos.

- [ ] **Step 3: Implementar `contarFacetasActivas` y `CajonFiltros`**

El cajón es un `<dialog>` nativo a pantalla completa (trampa de foco y Escape
gratis), con una sección `<details>` por faceta. `BarraFiltros` renderiza el
botón "Filtros · N" por debajo de 640px (vía `matchMedia`, calculado tras montar
para no romper la hidratación, igual que hace hoy `comoTablaPorDefecto`) y los
popovers actuales por encima. Los chips viven fuera del `<dialog>` en ambos
casos.

- [ ] **Step 4: Verificar**

Run: `npm test -- filtros && npm run test:e2e -- cajon`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/components/corcho/CajonFiltros.tsx web/src/components/BarraFiltros.tsx web/src/lib/store.ts web/tests
git commit -m "feat: cajón de filtros táctil por debajo de 640px"
```

---

### Task 5: Componente `Matriz`

**Files:**
- Create: `web/src/components/corcho/Matriz.tsx`
- Modify: `web/src/components/MatrizTemasGrafico.tsx`, `web/src/components/MatrizAutorEpisodio.tsx`
- Test: `web/tests/unit/matriz.test.ts`, `web/tests/e2e/matriz.spec.ts`

**Interfaces:**
- Consumes: `Index` de `src/lib/tipos.ts`, `filtrarIndices`.
- Produces: `agruparPorTemporada(index: Index): GrupoTemporada[]` donde
  `GrupoTemporada = { clave: string; etiqueta: string; epIdxs: number[] }`, en
  `src/lib/temporadas.ts` — la usan también las Tareas 6 y 8.
  `Matriz({ filas, grupo, intensidad })`.

- [ ] **Step 1: Escribir los tests**

`tests/unit/matriz.test.ts`:
```ts
test("agrupa en los 8 grupos reales", () => {
  expect(agruparPorTemporada(index).map(g => g.clave))
    .toEqual(["1","2","3","4","5","6","especiales","glosas"]);
});
test("todo episodio cae en exactamente un grupo", () => { /* suma = index.eps.length */ });
test("un episodio sin temas no rompe la matriz", () => { /* 5x22 no tiene tema */ });
```

`tests/e2e/matriz.spec.ts`:
```ts
test("la matriz de una temporada cabe sin scroll horizontal a 320px", async ({ page }) => {});
test("una etiqueta de fila larga se trunca con title accesible", async ({ page }) => {});
```

- [ ] **Step 2: Ejecutar y verificar que fallan**

Run: `npm test -- matriz && npm run test:e2e -- matriz`
Expected: FAIL.

- [ ] **Step 3: Implementar `agruparPorTemporada` y `Matriz`**

`Matriz` recibe ya las filas resueltas (temas o autorías) y un solo grupo de
temporada, y pinta una celda por episodio de ese grupo con
`--color-secuencial-N` según intensidad (escala raíz, como hoy). Selector de
grupo por chips encima.

- [ ] **Step 4: Reemplazar el cuerpo de los dos componentes de matriz por `Matriz`**

Ambos conservan su toggle de tabla gemela y su suscripción a `filtro$`.

- [ ] **Step 5: Verificar**

Run: `npm test && npm run test:e2e -- matriz`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add web/src/components/corcho/Matriz.tsx web/src/lib/temporadas.ts web/src/components/MatrizTemasGrafico.tsx web/src/components/MatrizAutorEpisodio.tsx web/tests
git commit -m "feat: matriz por temporada en vez de 130 columnas"
```

---

### Task 6: `Franja`, tipos a 4 + otros, y ranking fluido

**Files:**
- Create: `web/src/components/corcho/Franja.tsx`, `web/src/lib/tipos-plegado.ts`,
  `web/src/lib/ranking.ts`
- Modify: `web/src/components/AreaPorTipo.tsx:10,95`, `web/src/components/RankingAutores.tsx`
- Test: `web/tests/unit/tipos.test.ts`, `web/tests/e2e/explorar.spec.ts`

**Interfaces:**
- Consumes: `agruparPorTemporada` (Tarea 5).
- Produces:
  - `Franja({ valores, destacados })` — 8 barras de magnitud, una por grupo.
  - `plegarTipos(cuentas: Map<string, number>): { tipos: string[]; otros: number }`
    en `src/lib/tipos-plegado.ts`.
  - `rankingAutores(index: Index): { nombre: string; menciones: number }[]`,
    extraída de `RankingAutores.tsx` a `src/lib/ranking.ts` para poder probarla
    sin montar el componente.

- [ ] **Step 1: Escribir los tests**

`tests/unit/tipos.test.ts`:
```ts
test("conserva los cuatro tipos mayoritarios reales", () => {
  expect(plegarTipos(cuentasReales).tipos).toEqual(["libro","artículo","persona","película"]);
});
test("todo lo demás suma en otros", () => { /* otros === total - suma(los 4) */ });
test("el ranking excluye autor desconocido", () => {
  expect(rankingAutores(index).map(a => a.nombre)).not.toContain("desconocido");
});
test("sin menciones que coincidan, la franja devuelve 8 ceros, no un array vacío", () => {});
```

`tests/e2e/explorar.spec.ts`:
```ts
test("los nombres del ranking no se recortan a 320px", async ({ page }) => {});
test("con un filtro sin resultados aparece el estado vacío, no un gráfico plano", async ({ page }) => {});
```

- [ ] **Step 2: Ejecutar y verificar que fallan**

Run: `npm test -- tipos && npm run test:e2e -- explorar`
Expected: FAIL.

- [ ] **Step 3: Implementar `plegarTipos`, `Franja`, `rankingAutores` y el filtro de "desconocido"**

`MAX_TIPOS` pasa de 5 a 4. En `RankingAutores`, `marginLeft` se calcula del
nombre más largo en `ch` acotado al 40% del ancho disponible, y las menciones
con `autor === "desconocido"` se descartan antes de ordenar. En `AreaPorTipo`,
por debajo de 640px se muestra un grupo de temporada por vez, navegable con los
mismos chips que usa `Matriz` (Tarea 5), en vez de las 8 barras apretadas.

- [ ] **Step 4: Verificar**

Run: `npm test && npm run test:e2e -- explorar`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/components/corcho/Franja.tsx web/src/lib/tipos-plegado.ts web/src/components/AreaPorTipo.tsx web/src/components/RankingAutores.tsx web/tests
git commit -m "feat: 4 tipos + otros, franja por temporada y ranking fluido"
```

---

### Task 7: Grafo de diálogo como mini-corchos

**Files:**
- Create: `web/src/lib/dialogo.ts`
- Modify: `web/src/components/GrafoDialogo.tsx`
- Modify: `web/package.json` (quitar `sigma`, `graphology`, `graphology-layout-forceatlas2`)
- Test: `web/tests/unit/dialogo.test.ts`, `web/tests/e2e/dialogo.spec.ts`

**Interfaces:**
- Consumes: `dialogo.json` (`{ nodes, edges }`), `FichaCorcho`, `Cordel`.
- Produces: `componentes(grafo): Componente[]` ordenados por tamaño
  descendente, solo los de ≥ 4 nodos, en `src/lib/dialogo.ts`.

- [ ] **Step 1: Escribir los tests**

```ts
test("solo devuelve componentes de 4 nodos o más", () => {});
test("los ordena de mayor a menor", () => {});
test("la nota dice cuántas parejas sueltas quedan fuera", () => {});
```
E2E: navegar de "componente 1" a "componente 2" con los chips y comprobar que
cambian las obras; comprobar que no queda ningún `<canvas>` en la página.

- [ ] **Step 2: Ejecutar y verificar que fallan**

Run: `npm test -- dialogo && npm run test:e2e -- dialogo`
Expected: FAIL.

- [ ] **Step 3: Reescribir `GrafoDialogo` sobre las primitivas de corcho**

Un componente a la vez: `FichaCorcho` por obra y `Cordel` entre las que el
`edge` conecta. Chips "componente N de M" para navegar. Se conserva el toggle de
tabla gemela existente. Se borra todo el código de sigma/ForceAtlas2 y se
desinstalan las tres dependencias.

- [ ] **Step 4: Verificar**

Run: `npm test && npm run test:e2e -- dialogo && npm run build`
Expected: PASS y bundle más pequeño.

- [ ] **Step 5: Commit**

```bash
git add web/src/components/GrafoDialogo.tsx web/src/lib/dialogo.ts web/package.json web/package-lock.json web/tests
git commit -m "feat: grafo de diálogo como corchos navegables, sin sigma.js"
```

---

### Task 8: Pulso y `rangoMinutos`

**Files:**
- Create: `web/src/components/Pulso.tsx`
- Modify: `web/src/lib/store.ts` (campo `rangoMinutos` + clave de URL), `web/src/pages/explorar.astro`
- Test: `web/tests/unit/pulso.test.ts`, `web/tests/e2e/pulso.spec.ts`

**Interfaces:**
- Consumes: `agruparPorTemporada` (Tarea 5), `filtrarIndices`.
- Produces: `rangoMinutos: [number, number] | null` en `Filtro`;
  `normalizarRango(min: unknown, max: unknown): [number, number] | null`.

- [ ] **Step 1: Escribir los tests**

```ts
test("un rango invertido se normaliza", () => {
  expect(normalizarRango(90, 10)).toEqual([10, 90]);
});
test("valores no numéricos o negativos se descartan", () => {
  expect(normalizarRango("x", 10)).toBeNull();
  expect(normalizarRango(-5, 10)).toBeNull();
});
test("el rango viaja a la query string y vuelve igual", () => {});
test("las menciones sin inicio_s quedan fuera del pulso", () => {
  // una mención con inicio_s undefined no aparece en los puntos
});
test("el filtro de rango recorta por minuto, no por segundo", () => {});
```

- [ ] **Step 2: Ejecutar y verificar que fallan**

Run: `npm test -- pulso`
Expected: FAIL.

- [ ] **Step 3: Implementar `rangoMinutos`, `normalizarRango` y `Pulso`**

`Pulso` dibuja una fila por grupo de temporada —alineada a la misma retícula de
8 que `Franja`, pero con marcas propias, no con sus barras de magnitud— y
distribuye los puntos en beeswarm vertical según el minuto. El color sale de
`--color-tono-*` y cada punto lleva la forma redundante de `.punto-tono`.
Debajo, dos `<input type="range">` para el rango, que escriben en el store con
debounce de 150 ms.

- [ ] **Step 4: Montar `Pulso` en `/explorar` y verificar**

Run: `npm test && npm run test:e2e -- pulso`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/components/Pulso.tsx web/src/lib/store.ts web/src/pages/explorar.astro web/tests
git commit -m "feat: gráfico de pulso con filtro de rango de minutos"
```

---

### Task 9: Regleta, tabla y barrido de páginas

**Files:**
- Modify: `web/src/components/Regleta.tsx`, `web/src/components/Tabla.tsx`,
  `web/src/components/TablaCondicional.tsx`, `web/src/components/Buscador.tsx`
- Modify: las 8 páginas restantes de `web/src/pages/`
- Test: `web/tests/e2e/barrido.spec.ts`

**Interfaces:**
- Consumes: todas las primitivas y tokens anteriores.

- [ ] **Step 1: Escribir el barrido**

`tests/e2e/barrido.spec.ts` — para cada ruta (`/`, `/buscar`, `/explorar`,
`/sobre`, y una de ejemplo de `/episodio`, `/autor`, `/obra`, `/tema`,
`/figura`, `/tipo`, `/temporada`):
```ts
test(`${ruta} no desborda y usa el fondo oscuro`, async ({ page }) => {
  // scrollWidth <= clientWidth, y getComputedStyle(body).backgroundColor
  // resuelve al token de fondo
});
```

- [ ] **Step 2: Ejecutar y ver qué rutas fallan**

Run: `npm run test:e2e -- barrido`
Expected: FAIL en las rutas aún sin re-skin; la lista de fallos es la lista de
trabajo de esta tarea.

- [ ] **Step 3: Re-skin de Regleta (chinchetas por mención, color y forma de tono) y de las tablas (solo color, densidad intacta)**

- [ ] **Step 4: Arreglar las rutas que el barrido marque**

- [ ] **Step 5: Verificar todo el conjunto**

Run: `npm test && npm run test:e2e && npm run build && npm run check`
Expected: PASS en los cuatro.

- [ ] **Step 6: Commit**

```bash
git add web/src web/tests
git commit -m "feat: completar el re-skin en regleta, tablas y el resto de páginas"
```
