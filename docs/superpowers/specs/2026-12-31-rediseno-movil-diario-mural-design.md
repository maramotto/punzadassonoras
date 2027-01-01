# Rediseño móvil "Diario mural" — diseño

## Intención y por qué

universopunzadas.com existe para que cualquiera pueda buscar una referencia citada
en el podcast y llegar a la cita exacta. Hoy eso falla en lo más básico: en
pantalla de móvil, la pieza central de la portada (matriz 37 temas × 130
episodios) es ilegible, la barra de filtros no es responsive (los popovers se
salen de la pantalla) y el resto de gráficos de `/explorar` no tiene una forma
pensada para dedo y pantalla pequeña. El sitio, además, se ve genérico.

Esta fase rehace **el estilo visual y la forma de cada gráfico**. No toca la
arquitectura de datos ni las rutas ya decididas en `plan-web-graficos.md` (siguen
siendo las mismas 11 páginas, el mismo `index.json`, el mismo Astro 5 + islas de
React + Orama + TanStack Table).

Este documento **se apoya en `docs/paleta-universo-punzadas.md`** y no lo
contradice: aquella especificación derivó toda la paleta de la tinta del lettering
a mano y dejó calculada también la variante oscura. Lo que aquí se hace es elegir
esa variante oscura y pagar las dos facturas que el propio documento anticipó (la
marca y los categóricos).

## Decisiones tomadas

### Por Mara

- Estilo ganador: **Diario mural** — corcho negro de investigación, chinchetas,
  cordel e hilo rojo para "en diálogo con". Validado en prototipo.
- Mobile-first en **todo el sitio**, no solo portada.
- Prioridad T6 + Las Glosas: lo primero que se ve al entrar a la portada.
- Se mantiene la separación `/buscar` (texto libre) vs `/explorar` (gráficos).
- Filtros en móvil: bandeja ("cajón de filtros") al tocar un botón con contador;
  los chips de lo ya activo quedan siempre visibles fuera de la bandeja.
- Grafo de diálogo: se sustituye el canvas de fuerza por navegación componente a
  componente con el lenguaje de corcho.
- **La marca va sobre una etiqueta de papel clavada.** El lettering
  (`marca/*.svg`) lleva la tinta oscura horneada en los paths; en vez de
  re-exportarlo en tinta clara (que exigiría tener los originales), el wordmark
  vive sobre un trozo de papel claro sujeto con chincheta. En un collage, eso es
  más auténtico que un logo flotando, y evita mantener dos juegos de SVG.
- **"Morado" = ciruela en los datos, violeta en la interfaz.** La codificación de
  datos se queda en la familia ya verificada (vino, ciruela, malva de la propia
  tinta); el violeta vivo se reserva para cromo de interfaz —estado activo, foco,
  botones— donde no codifica ningún dato.
- **No se añaden facetas nuevas**: `tono` y `soporte` se quedan fuera de esta
  fase. El estado de filtro sigue siendo el que ya existe.

### Mías, por resolver conflictos del código actual (revísalas)

- **Breakpoint: 640px**, el que ya usa `src/lib/movil.ts`, no 768px. Una sola
  fuente de verdad.
- **El tono NO se recodifica con una paleta de estado** (verde/ámbar/rojo). El
  proyecto ya resolvió esto: divergente por luminosidad dentro de la familia +
  redundancia de forma, y `.punto-tono` (relleno / anillo / medio relleno) ya
  está construido. Se conserva tal cual, re-escalonado para fondo oscuro.
- En `soporte` hay cadenas vacías además de `"sin determinar"`; si algún día se
  expone como faceta, las vacías quedan fuera. (Fuera de alcance ahora.)
- Anchuras de validación visual: **320 / 375 / 640 / 1440**. No hay arnés de
  tests en el repo (ni vitest ni playwright), así que la verificación de esta
  fase es visual y manual salvo que decidamos montar uno.

## Lo que hay hoy (auditoría del código)

- **`store.ts`**: soporta `temporada, tema, tipo, funcion, alcance, confianza`
  (multiselección) + `episodio, autor, obra, figura` (única) + `q`. Falta
  `rangoMinutos`, que `plan-web-graficos.md` sí especificaba y que el Pulso
  necesita: se añade como campo y clave de query string.
- **`BarraFiltros.tsx`**: las 8 columnas de UI existen como popovers con posición
  absoluta y **no hay ningún breakpoint**: en móvil el popover se sale de la
  pantalla. Es la causa directa de los "objetivos táctiles pequeños" y el
  componente más urgente de esta fase.
- **`GrafoDialogo.tsx`**: sigma.js + graphology, ForceAtlas2, dibuja solo los
  nodos de componente ≥ 4. Ya tiene toggle "ver como tabla" que por defecto se
  activa en móvil. Se sustituye por los mini-corchos; se conserva la tabla gemela.
- **`AreaPorTipo.tsx` y `RankingAutores.tsx`**: son barras de Observable Plot
  (`Plot.barY` / `Plot.barX`), ya con tabla gemela y caída a tabla en móvil. El
  trabajo es re-skin + arreglar el `marginLeft: 190` fijo, que no se adapta a
  pantallas estrechas. No hace falta un tipo de gráfico nuevo.
- **`Regleta.tsx` ya existe** (92 líneas, montada en `/episodio/[id].astro`): es
  re-skin, no trabajo nuevo.
- **`Pulso.tsx` no existe todavía** — es el único gráfico realmente nuevo.
- **Cifras reales de `web/public/data/index.json`: 130 episodios, 6.218
  menciones, 8 agrupaciones de temporada** (1–6 + Especiales + Las Glosas). Las
  cifras de `plan-web-graficos.md` (118 / 5.592 / 7) están desactualizadas: todo
  componente agregado por temporada lleva **8 barras, no 7**.

## Paleta — tema oscuro

Los tokens semánticos y la rampa secuencial salen tal cual de
`docs/paleta-universo-punzadas.md` §5, ya verificados (texto/fondo 16,99:1 AAA ·
tenue/fondo 7,86:1 AAA · acento/fondo 6,86:1 AA, todo en gamut sRGB):

```css
--color-fondo:           oklch(15% 0.020 15);  /* #130808 */
--color-superficie:      oklch(19% 0.024 15);  /* #1D0F10 */
--color-superficie-alta: oklch(25% 0.030 15);  /* #2F1C1D */
--color-borde:           oklch(34% 0.035 12);  /* #483033 */
--color-texto:           oklch(95% 0.010 15);  /* #F5ECEC */
--color-texto-tenue:     oklch(72% 0.025 12);  /* #B49FA0 */
--color-acento:          oklch(70% 0.160 18);  /* #F16F78 */
/* La rampa secuencial se INVIERTE: de oscuro a claro. */
--color-secuencial-1: oklch(28% 0.040 15);  /* #3A2022 */
--color-secuencial-2: oklch(40% 0.090 18);  /* #703135 */
--color-secuencial-3: oklch(54% 0.150 20);  /* #B54249 */
--color-secuencial-4: oklch(68% 0.170 20);  /* #EF656B */
--color-secuencial-5: oklch(82% 0.120 15);  /* #FFA3AB */
```

### Categóricos: 4 + otros (antes 6 + otros)

`paleta-universo-punzadas.md` §5 avisaba de que los categóricos del tema claro
"no sirven tal cual sobre negro: cat-1 y cat-4 se hunden". Re-escalonados y
validados contra el fondo `#130808`, el resultado es que **en oscuro caben cuatro,
no seis**:

```css
--color-cat-1: oklch(52% 0.170  25);  /* #b63132  rojo profundo */
--color-cat-2: oklch(66% 0.140   8);  /* #d86a82  coral         */
--color-cat-3: oklch(50% 0.150 345);  /* #9b3876  vino          */
--color-cat-4: oklch(64% 0.130 322);  /* #b170bb  lila          */
--color-cat-otros: oklch(58% 0.015 340); /* gris rosado         */
```

Verificado con el validador de paleta: banda de luminosidad ✓ · suelo de croma ✓ ·
separación daltónica ΔE 14,2 (deutan) ✓ · visión normal ΔE 15,2 ✓ · contraste ≥3:1 ✓.
**Con una quinta ranura falla**: el par vino↔magenta cae a ΔE 7,2, indistinguible
incluso con visión plena, así que no se fuerza.

Encaja con los datos sin recortar nada real. Contado sobre el `index.json` de
hoy (130 episodios, 6.218 menciones): libro 3.686 · artículo 721 · persona 644 ·
**otro 280** · película 251 · concepto 187 · serie 118 · obra de arte 89. Ojo con
el cuarto puesto: lo ocupa `otro`, que es un cajón de sastre y **no puede llevar
color propio** — daría una leyenda con "otro" y "otros" a la vez. Los cuatro
colores van a libro, artículo, persona y película, y todo lo demás (incluido
`otro`) se pliega en "otros": 5.302 con color + 916 en otros = 6.218. En
`AreaPorTipo.tsx`, `MAX_TIPOS` pasa de 5 a **4** (el recorte de 8→6 del documento
de paleta ya está aplicado en el código).

Las cifras de `plan-web-graficos.md` (agosto 2026: libro 3.420, artículo 629…)
están desfasadas; cuenta siempre del `index.json`.

### Tono

Se conserva el mecanismo ya construido —divergente por luminosidad dentro de la
familia, con redundancia de forma en `.punto-tono`— re-escalonado a la banda
oscura. La redundancia de forma es lo que permite que el tono no dependa del
matiz, que es justo lo que una paleta monofamilia no puede garantizar.

### Violeta de interfaz

Un solo token, fuera de la codificación de datos, para estado activo / foco /
botón primario. Verificado contra el rojo de acento para que no se confundan.

## Sistema visual compartido

Se construye una vez, bajo `src/components/corcho/`, y se reutiliza en las 11
páginas: `EtiquetaMarca` (la etiqueta de papel clavada con el wordmark),
`FichaCorcho` (ficha de papel girada con chincheta), `Cordel` (hilo rojo entre
fichas), `Matriz` (micro-matriz tema/autor × episodios de una temporada),
`Franja` (fila de 8 barras, una por agrupación de temporada), `CajonFiltros` (el
drawer) y `Sello` (etiqueta "NUEVO" rotada).

## Gráfico a gráfico

1. **Portada — corcho de T6 y Las Glosas.** Fichas de los episodios más recientes
   ancladas arriba con el cordel rojo hacia las obras citadas; debajo, miniatura
   del mapa completo que enlaza a `/explorar`.
2. **Matriz de temas (`/explorar`).** Componente `Matriz` con selector de
   temporada, nunca 130 columnas de golpe. Recalcula contra los filtros activos.
3. **Matriz autor × episodio.** Mismo `Matriz`; filas = 24 autorías más citadas.
4. **Ranking de autorías.** Se mantiene `Plot.barX` con `marginLeft` fluido (en
   `ch`) y re-skin; nombre como mini `FichaCorcho`.
5. **Barras por tipo.** Se mantiene `Plot.barY` agrupado con los 4 categóricos +
   otros y leyenda siempre visible; en móvil, una temporada por "página" con
   swipe, reutilizando `Franja`.
6. **Pulso (fecha × minuto) — nuevo.** En vez de dispersión de 6.218 puntos
   sueltos: small multiples, una `Franja` por agrupación de temporada con un
   beeswarm vertical comprimido del minuto de mención, color por tono con el
   mecanismo existente (luminosidad + forma). El rango de minutos se filtra con
   un slider nativo de dos tiradores, no con brush de arrastre, y escribe en el
   nuevo campo `rangoMinutos` del store.
7. **Grafo de diálogo → mini-corchos.** Se retira el canvas de fuerza en todas
   las anchuras, para no mantener dos implementaciones del mismo dato:
   navegación por chips "componente 1 de 26", cada uno un `FichaCorcho` +
   `Cordel` por obra. Se conserva la tabla gemela.
8. **Regleta del episodio — re-skin.** Chinchetas sobre la línea de tiempo en vez
   de marcas neutras; color por tono con el mecanismo existente.
9. **Tabla (gemela de todo lo anterior).** La única pieza que **no** se disfraza
   de corcho: densidad alta, sin rotaciones ni chinchetas — prioriza lectura
   rápida y rendimiento de virtualización. Se re-skinnea solo en color.

## El cajón de filtros (`BarraFiltros` → responsive)

- **≥ 640px**: se mantiene el patrón actual (popovers en barra pegajosa).
- **< 640px**: botón "Filtros · N" con contador de facetas activas que abre una
  bandeja a pantalla completa, estilo ficha de corcho, con una sección expandible
  por faceta. Los chips de filtros activos con aspa quedan siempre visibles fuera
  de la bandeja, como hoy.

## No-goals de esta fase

- No se toca el pipeline de datos (`14_build_web_data.py`, `index.json`) ni las
  rutas.
- No se añaden las facetas `tono` ni `soporte`.
- No se re-exportan los SVG de la marca (lo resuelve la etiqueta de papel).
- No se mantiene el grafo de fuerza ni como "modo avanzado" de escritorio.
- No se añade reproductor de audio ni descarga de datos.

## Qué queda al criterio de quien lo construya

- Valores exactos de rotación/sombra por ficha, mientras se mantenga el tono
  "papel, no plantilla".
- Si `--color-fondo` y compañía se renombran a `--bg` etc. o se mantienen los
  nombres actuales con los valores nuevos. Recomendado: **mantener los nombres**,
  cambiar solo los valores — son 620 líneas de CSS más estilos en línea.
- Orden interno de los acordeones del cajón (se propone el mismo de hoy).
- Cuántas fichas lleva la portada y qué obras reciben `Cordel`.
