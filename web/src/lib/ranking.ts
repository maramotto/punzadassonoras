import type { Index } from "./tipos";

/** Ausencia de dato, no una persona. Son 301 menciones, el segundo "autor"
 * mas frecuente del archivo por detras de Barthes: si entra en el ranking
 * sale un podio encabezado por una etiqueta tecnica. Queda fuera de aqui y
 * de las paginas de autoria; el dato sigue en las menciones. */
const SIN_AUTORIA = new Set(["sin determinar", "desconocido", ""]);

export interface FilaAutor {
  autor: string;
  menciones: number;
  obras: number;
  episodios: number;
}

/** Ranking de autorias sobre una porcion ya filtrada del index.
 * Recibe los indices de mencion (los que devuelve filtrarIndices) en vez de
 * aplicar el filtro por su cuenta, para que el componente no tenga que
 * calcular la misma porcion dos veces. */
export function rankingAutores(index: Index, idxsFiltrados: number[]): FilaAutor[] {
  const porAutor = new Map<string, { menciones: number; obras: Set<string>; episodios: Set<number> }>();

  for (const i of idxsFiltrados) {
    const fila = index.refs[i];
    const autor = index.aut[fila[1]];
    if (!autor || SIN_AUTORIA.has(autor)) continue;

    let a = porAutor.get(autor);
    if (!a) {
      a = { menciones: 0, obras: new Set(), episodios: new Set() };
      porAutor.set(autor, a);
    }
    a.menciones++;
    const obra = index.obr[fila[2]];
    if (obra) a.obras.add(obra);
    a.episodios.add(fila[0]);
  }

  return [...porAutor.entries()]
    .map(([autor, a]) => ({ autor, menciones: a.menciones, obras: a.obras.size, episodios: a.episodios.size }))
    .sort((a, b) => b.menciones - a.menciones || a.autor.localeCompare(b.autor, "es"));
}

/** Ancho de la banda de nombres de un grafico de barras horizontales, en px.
 * El valor fijo de antes (190) recortaba los nombres largos en pantalla
 * estrecha y desperdiciaba banda en pantalla ancha. Se estima del nombre mas
 * largo y se acota al 40% del ancho disponible, que es donde la barra deja
 * de tener sitio para decir nada. */
export function anchoBandaNombres(nombres: string[], anchoTotal: number): number {
  const masLargo = nombres.reduce((max, n) => Math.max(max, n.length), 0);
  const estimado = masLargo * 7.2 + 12; // ~7.2px por caracter a 0.8rem en DM Sans
  const techo = Math.max(72, anchoTotal * 0.4);
  return Math.round(Math.min(estimado, techo));
}
