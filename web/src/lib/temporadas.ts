import { etiquetaTemporada } from "./store";
import type { Index } from "./tipos";

/** Las ocho agrupaciones reales del archivo, en orden cronologico de estreno.
 * No son siete: ademas de las seis temporadas estan Las Glosas (13 episodios,
 * 1x01-1x13) y los especiales. Cualquier grafico agregado por temporada pinta
 * ocho unidades, no siete. */
export const GRUPOS = ["1", "2", "3", "4", "5", "6", "Especial", "Glosas"] as const;

export type ClaveGrupo = (typeof GRUPOS)[number];

export interface GrupoTemporada {
  clave: ClaveGrupo;
  etiqueta: string;
  /** Indices dentro de index.eps, ordenados por fecha. */
  epIdxs: number[];
}

const ETIQUETAS: Record<ClaveGrupo, string> = {
  "1": "Temporada 1",
  "2": "Temporada 2",
  "3": "Temporada 3",
  "4": "Temporada 4",
  "5": "Temporada 5",
  "6": "Temporada 6",
  Especial: "Especiales",
  Glosas: "Las Glosas",
};

/** Reparte los episodios del index en los ocho grupos. Devuelve siempre los
 * ocho, aunque alguno quede vacio: un grafico que agrega por temporada tiene
 * que poder pintar el hueco en vez de descolocar la retícula. */
export function agruparPorTemporada(index: Index): GrupoTemporada[] {
  const porClave = new Map<ClaveGrupo, number[]>(GRUPOS.map((g) => [g, []]));

  index.eps.forEach((ep, i) => {
    const clave = etiquetaTemporada(ep[5], ep[1]) as ClaveGrupo;
    porClave.get(clave)?.push(i);
  });

  return GRUPOS.map((clave) => ({
    clave,
    etiqueta: ETIQUETAS[clave],
    epIdxs: (porClave.get(clave) ?? []).sort((a, b) =>
      index.eps[a][3].localeCompare(index.eps[b][3]),
    ),
  }));
}
