import type { Dialogo } from "./tipos";

/** Por debajo de esto, un grupo no da para tablero: son parejas y tercetos
 * sueltos. Se cuentan en la nota al pie, no se dibujan. */
export const TAMANIO_MINIMO_COMPONENTE = 4;

export interface Vecina {
  /** Indice dentro de dialogo.nodes. */
  idx: number;
  titulo: string;
  /** Coocurrencias entre las dos obras. */
  peso: number;
}

export interface Componente {
  /** Indices dentro de dialogo.nodes, de mas a menos conectada. */
  idxs: number[];
  /** La mas conectada del grupo: la entrada por defecto al tablero. */
  centroPorDefecto: number;
  tamanio: number;
}

export interface MapaDialogo {
  /** Solo los componentes de 4 nodos o mas, de mayor a menor. */
  componentes: Componente[];
  /** Vecinas por indice de nodo, de mayor a menor peso. */
  vecinasPorIdx: Map<number, Vecina[]>;
  /** Cuantos grupos de 2 o 3 obras quedan fuera. */
  gruposSueltos: number;
  /** Cuantas obras hay en esos grupos sueltos. */
  obrasSueltas: number;
  /** Obras dibujadas, es decir las que viven en componentes de 4 o mas. */
  obrasDibujadas: number;
}

/** Reparte el grafo en componentes conexos de verdad, recorriendo las aristas.
 *
 * El campo `componente` que trae dialogo.json es el TAMANO del grupo de cada
 * nodo, no su identidad: sirve para filtrar los pequenos, pero no para saber
 * que nodos van juntos. Para navegar grupo a grupo hace falta la identidad,
 * asi que se calcula aqui con union-find. */
export function analizarDialogo(dialogo: Dialogo): MapaDialogo {
  const n = dialogo.nodes.length;
  const padre = Array.from({ length: n }, (_, i) => i);

  function raiz(x: number): number {
    while (padre[x] !== x) {
      padre[x] = padre[padre[x]];
      x = padre[x];
    }
    return x;
  }

  for (const [a, b] of dialogo.edges) {
    const ra = raiz(a);
    const rb = raiz(b);
    if (ra !== rb) padre[ra] = rb;
  }

  const vecinasPorIdx = new Map<number, Vecina[]>();
  for (const [a, b, peso] of dialogo.edges) {
    const na = dialogo.nodes[a];
    const nb = dialogo.nodes[b];
    if (!na || !nb) continue;
    if (!vecinasPorIdx.has(a)) vecinasPorIdx.set(a, []);
    if (!vecinasPorIdx.has(b)) vecinasPorIdx.set(b, []);
    vecinasPorIdx.get(a)!.push({ idx: b, titulo: nb.titulo, peso });
    vecinasPorIdx.get(b)!.push({ idx: a, titulo: na.titulo, peso });
  }
  for (const lista of vecinasPorIdx.values()) {
    lista.sort((x, y) => y.peso - x.peso || x.titulo.localeCompare(y.titulo, "es"));
  }

  const porRaiz = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = raiz(i);
    if (!porRaiz.has(r)) porRaiz.set(r, []);
    porRaiz.get(r)!.push(i);
  }

  const grados = (i: number) => vecinasPorIdx.get(i)?.length ?? 0;

  const componentes: Componente[] = [];
  let gruposSueltos = 0;
  let obrasSueltas = 0;

  for (const idxs of porRaiz.values()) {
    if (idxs.length < TAMANIO_MINIMO_COMPONENTE) {
      gruposSueltos += 1;
      obrasSueltas += idxs.length;
      continue;
    }
    const ordenados = [...idxs].sort(
      (a, b) =>
        grados(b) - grados(a) ||
        dialogo.nodes[b].menciones - dialogo.nodes[a].menciones ||
        dialogo.nodes[a].titulo.localeCompare(dialogo.nodes[b].titulo, "es"),
    );
    componentes.push({ idxs: ordenados, centroPorDefecto: ordenados[0], tamanio: ordenados.length });
  }

  componentes.sort((a, b) => b.tamanio - a.tamanio);

  return {
    componentes,
    vecinasPorIdx,
    gruposSueltos,
    obrasSueltas,
    obrasDibujadas: componentes.reduce((suma, c) => suma + c.tamanio, 0),
  };
}
