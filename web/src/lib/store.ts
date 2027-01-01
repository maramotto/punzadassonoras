// Estado global de filtros, compartido entre todas las islas de React de una
// misma pagina. Una sola barra de filtros pegajosa arriba controla esto; nunca
// hay un filtro dentro de la tarjeta de un grafico. Sincronizado en ambos
// sentidos con la query string, asi que cualquier vista filtrada es un enlace.
import { atom } from "nanostores";
import type { Index } from "./tipos";

export interface Filtro {
  q: string;
  temporada: string[];
  tema: string[];
  tipo: string[];
  funcion: string[];
  alcance: string[];
  confianza: string[];
  episodio: string | null;
  autor: string | null;
  obra: string | null;
  figura: string | null;
  /** Tramo de minutos DENTRO del episodio, [desde, hasta] inclusive. Lo pone
   * el Pulso. null = sin recorte. */
  rangoMinutos: [number, number] | null;
}

export const FILTRO_VACIO: Filtro = {
  q: "",
  temporada: [],
  tema: [],
  tipo: [],
  funcion: [],
  alcance: [],
  confianza: [],
  episodio: null,
  autor: null,
  obra: null,
  figura: null,
  rangoMinutos: null,
};

/** El episodio mas largo del archivo dura 89 minutos; el percentil 99 de las
 * menciones cae en el 74. Noventa cubre todo con margen y es un tope redondo
 * para los deslizadores. */
export const MINUTO_MAX = 90;

/** Convierte lo que venga de la URL (o de un deslizador) en un rango usable,
 * o null. Acepta basura a proposito: la query string es editable a mano y un
 * enlace compartido puede llegar con cualquier cosa.
 * - no numerico, infinito o negativo -> null
 * - invertido (90, 10) -> se endereza a [10, 90]
 * - fuera de escala -> se recorta a [0, MINUTO_MAX]
 * - el rango completo -> null, que es lo mismo que no filtrar */
export function normalizarRango(desde: unknown, hasta: unknown): [number, number] | null {
  // Ausencia primero, y explicitamente: Number(null) y Number("") valen 0, no
  // NaN, asi que sin este guardia una URL sin ?min ni ?max -es decir, la carga
  // normal de la pagina- se leeria como "del minuto 0 al 0" y escondería casi
  // todas las menciones.
  if (desde == null || hasta == null || desde === "" || hasta === "") return null;

  const a = Number(desde);
  const b = Number(hasta);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a < 0 || b < 0) return null;

  const lo = Math.max(0, Math.min(Math.floor(Math.min(a, b)), MINUTO_MAX));
  const hi = Math.max(0, Math.min(Math.ceil(Math.max(a, b)), MINUTO_MAX));
  if (lo === 0 && hi >= MINUTO_MAX) return null;
  return [lo, hi];
}

export const filtro$ = atom<Filtro>(FILTRO_VACIO);

export function actualizarFiltro(cambios: Partial<Filtro>) {
  filtro$.set({ ...filtro$.get(), ...cambios });
}

export function alternarValor(campo: "temporada" | "tema" | "tipo" | "funcion" | "alcance" | "confianza", valor: string) {
  const actual = filtro$.get();
  const lista = actual[campo];
  const nueva = lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
  actualizarFiltro({ [campo]: nueva } as Partial<Filtro>);
}

export function limpiarFiltro() {
  filtro$.set(FILTRO_VACIO);
}

/** Cuantas facetas tienen algo puesto, para el contador del boton "Filtros"
 * en movil. Cuenta una por campo, no una por valor: "Tipo: libro, articulo"
 * es UNA faceta activa. La busqueda de texto libre no cuenta, porque vive en
 * su propia caja, siempre visible y fuera del cajon. */
export function contarFacetasActivas(f: Filtro): number {
  let n = 0;
  for (const campo of CAMPOS_LISTA) if (f[campo].length > 0) n++;
  for (const campo of CAMPOS_TEXTO) if (f[campo] != null) n++;
  // El tramo de minutos tambien cuenta aunque se ponga desde el Pulso y no
  // desde el cajon: si recorta resultados tiene que notarse en el contador,
  // o el usuario ve menos menciones sin ninguna pista de por que. Se quita
  // con "Limpiar filtros", que aparece porque hayFiltrosActivos ya lo mira.
  if (f.rangoMinutos) n++;
  return n;
}

export function hayFiltrosActivos(f: Filtro): boolean {
  return (
    f.q !== "" ||
    f.temporada.length > 0 ||
    f.tema.length > 0 ||
    f.tipo.length > 0 ||
    f.funcion.length > 0 ||
    f.alcance.length > 0 ||
    f.confianza.length > 0 ||
    f.episodio !== null ||
    f.autor !== null ||
    f.obra !== null ||
    f.figura !== null ||
    f.rangoMinutos !== null
  );
}

export function normalizarBusqueda(s: string): string {
  return s
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
}

/** Aplica el filtro activo sobre index.refs y devuelve las posiciones que
 * sobreviven. O(n) sobre ~5900 filas: no hace falta indexar para esto, el
 * indexado con tolerancia a erratas es cosa del buscador (Orama, /buscar). */
export function filtrarIndices(index: Index, f: Filtro): number[] {
  const temporadaSet = new Set(f.temporada);
  const temaIdxSet = f.tema.length ? new Set(f.tema.map((t) => index.temas.indexOf(t))) : null;
  const qNorm = f.q ? normalizarBusqueda(f.q) : null;
  const episodioIdx = f.episodio ? index.eps.findIndex((e) => e[0] === f.episodio) : -1;

  const resultado: number[] = [];
  for (let i = 0; i < index.refs.length; i++) {
    const [epIdx, autIdx, obrIdx, parIdx, tipIdx, funIdx, , , alcIdx, conIdx] = index.refs[i];
    const ep = index.eps[epIdx];

    if (f.episodio && epIdx !== episodioIdx) continue;
    if (f.autor && index.aut[autIdx] !== f.autor) continue;
    if (f.obra && index.obr[obrIdx] !== f.obra) continue;
    if (f.figura && index.par[parIdx] !== f.figura) continue;

    if (temporadaSet.size) {
      const etiqueta = etiquetaTemporada(ep[5], ep[1]);
      if (!temporadaSet.has(etiqueta)) continue;
    }
    if (temaIdxSet && !ep[7].some((t) => temaIdxSet.has(t))) continue;
    if (f.tipo.length && !f.tipo.includes(index.tip[tipIdx])) continue;
    if (f.funcion.length && !f.funcion.includes(index.fun[funIdx])) continue;
    if (f.alcance.length && !f.alcance.includes(index.alc[alcIdx])) continue;
    if (f.confianza.length && !f.confianza.includes(index.con[conIdx])) continue;

    if (f.rangoMinutos) {
      // Las menciones sin marca de tiempo (4 en el archivo de hoy) quedan
      // fuera en cuanto hay recorte de minutos: no se sabe en que tramo caen,
      // y colarlas en el minuto 0 seria inventarselo.
      const inicioS = index.refs[i][10];
      if (inicioS == null) continue;
      const minuto = inicioS / 60;
      if (minuto < f.rangoMinutos[0] || minuto > f.rangoMinutos[1]) continue;
    }

    if (qNorm) {
      const cita = index.refs[i][11];
      const hay =
        normalizarBusqueda(index.aut[autIdx]).includes(qNorm) ||
        normalizarBusqueda(index.obr[obrIdx]).includes(qNorm) ||
        normalizarBusqueda(cita).includes(qNorm);
      if (!hay) continue;
    }

    resultado.push(i);
  }
  return resultado;
}

/** "1".."6" para temporadas numeradas, "Especial" para sueltos sin numerar
 * y sin "Glosas" en el codigo, "Glosas" para los episodios de Las Glosas. */
export function etiquetaTemporada(temporada: number | null, codigo: string): string {
  if (codigo.startsWith("Glosas")) return "Glosas";
  if (temporada == null) return "Especial";
  return String(temporada);
}

// --- vocabulario de las facetas -------------------------------------------
// Vive aqui, y no dentro de BarraFiltros, porque desde el rediseño movil hay
// DOS superficies que pintan las mismas facetas: los popovers de escritorio y
// el cajon de movil. Duplicar el orden o las opciones en dos sitios es como
// se desincronizan.

export type CampoMulti = "temporada" | "tema" | "tipo" | "alcance" | "funcion" | "confianza";

export type Faceta =
  | { tipo: "multi"; campo: CampoMulti; etiqueta: string }
  | { tipo: "combo"; campo: "episodio" | "autor"; etiqueta: string };

/** Orden pedido: Temporada, Episodio, Tema, Autor, Tipo, Alcance, Función,
 * Confianza. Episodio y Autor son de seleccion unica con buscador (1.268
 * autorias / 130 episodios no caben como checkboxes); el resto son
 * multiseleccion de vocabulario cerrado y pequeño. */
export const FACETAS: Faceta[] = [
  { tipo: "multi", campo: "temporada", etiqueta: "Temporada" },
  { tipo: "combo", campo: "episodio", etiqueta: "Episodio" },
  { tipo: "multi", campo: "tema", etiqueta: "Tema" },
  { tipo: "combo", campo: "autor", etiqueta: "Autor" },
  { tipo: "multi", campo: "tipo", etiqueta: "Tipo" },
  { tipo: "multi", campo: "alcance", etiqueta: "Alcance" },
  { tipo: "multi", campo: "funcion", etiqueta: "Función" },
  { tipo: "multi", campo: "confianza", etiqueta: "Confianza" },
];

export const FACETAS_MULTI = FACETAS.filter(
  (f): f is Extract<Faceta, { tipo: "multi" }> => f.tipo === "multi",
);

/** Cuenta en cuantos episodios distintos aparece cada tema. */
function episodiosPorTema(index: Index): Map<string, number> {
  const conteo = new Map<string, number>();
  for (const ep of index.eps) {
    for (const temaIdx of ep[7]) {
      const tema = index.temas[temaIdx];
      conteo.set(tema, (conteo.get(tema) ?? 0) + 1);
    }
  }
  return conteo;
}

/** Cuenta en cuantos episodios distintos aparece cada tipo. */
function episodiosPorTipo(index: Index): Map<string, number> {
  const vistos = new Map<string, Set<number>>();
  for (const fila of index.refs) {
    const [epIdx, , , , tipIdx] = fila;
    const tipo = index.tip[tipIdx];
    if (!tipo) continue;
    if (!vistos.has(tipo)) vistos.set(tipo, new Set());
    vistos.get(tipo)!.add(epIdx);
  }
  const conteo = new Map<string, number>();
  for (const [tipo, epIdxs] of vistos) conteo.set(tipo, epIdxs.size);
  return conteo;
}

function ordenarPorPresencia(valores: string[], conteo: Map<string, number>): string[] {
  return [...valores].sort((a, b) => (conteo.get(b) ?? 0) - (conteo.get(a) ?? 0) || a.localeCompare(b, "es"));
}

export function opcionesDe(index: Index, campo: CampoMulti): string[] {
  if (campo === "temporada") return ["1", "2", "3", "4", "5", "6", "Glosas", "Especial"];
  if (campo === "tema") return ordenarPorPresencia(index.temas, episodiosPorTema(index));
  if (campo === "tipo") return ordenarPorPresencia(index.tip.filter(Boolean), episodiosPorTipo(index));
  const tabla: Record<string, string[]> = {
    funcion: index.fun,
    alcance: index.alc,
    confianza: index.con,
  };
  return [...tabla[campo]].filter(Boolean).sort((a, b) => a.localeCompare(b, "es"));
}

/** Menciones por autoria, para ordenar las sugerencias del buscador de
 * autoria por relevancia en vez de alfabeticamente sobre 1.268 nombres. */
export function mencionesPorAutor(index: Index): Map<string, number> {
  const conteo = new Map<string, number>();
  for (const fila of index.refs) {
    const autor = index.aut[fila[1]];
    if (!autor || autor === "sin determinar") continue;
    conteo.set(autor, (conteo.get(autor) ?? 0) + 1);
  }
  return conteo;
}

// --- sincronizacion con la query string -----------------------------------

const CAMPOS_LISTA = ["temporada", "tema", "tipo", "funcion", "alcance", "confianza"] as const;
const CAMPOS_TEXTO = ["episodio", "autor", "obra", "figura"] as const;

export function filtroDesdeQueryString(qs: string): Filtro {
  const params = new URLSearchParams(qs);
  const f: Filtro = { ...FILTRO_VACIO };
  f.q = params.get("q") ?? "";
  for (const campo of CAMPOS_LISTA) {
    const valor = params.get(campo);
    f[campo] = valor ? valor.split(",") : [];
  }
  for (const campo of CAMPOS_TEXTO) {
    f[campo] = params.get(campo);
  }
  f.rangoMinutos = normalizarRango(params.get("min"), params.get("max"));
  return f;
}

export function queryStringDesdeFiltro(f: Filtro): string {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  for (const campo of CAMPOS_LISTA) {
    if (f[campo].length) params.set(campo, f[campo].join(","));
  }
  for (const campo of CAMPOS_TEXTO) {
    const valor = f[campo];
    if (valor) params.set(campo, valor);
  }
  if (f.rangoMinutos) {
    params.set("min", String(f.rangoMinutos[0]));
    params.set("max", String(f.rangoMinutos[1]));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

let sincronizado = false;

/** Conecta el store con la URL: la lee al arrancar y la reescribe (sin apilar
 * historial) en cada cambio. Idempotente, solo se conecta una vez por carga
 * de pagina aunque varias islas la invoquen. */
export function conectarUrl() {
  if (sincronizado || typeof window === "undefined") return;
  sincronizado = true;

  filtro$.set(filtroDesdeQueryString(window.location.search));

  filtro$.subscribe((f) => {
    const qs = queryStringDesdeFiltro(f);
    const nueva = `${window.location.pathname}${qs}${window.location.hash}`;
    if (nueva !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(null, "", nueva);
    }
  });

  window.addEventListener("popstate", () => {
    filtro$.set(filtroDesdeQueryString(window.location.search));
  });
}
