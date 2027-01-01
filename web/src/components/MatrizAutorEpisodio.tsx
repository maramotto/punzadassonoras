import { useEffect, useMemo, useState } from "react";
import { useStore } from "@nanostores/react";
import { actualizarFiltro, filtrarIndices, filtro$ } from "../lib/store";
import { cargarIndex } from "../lib/datos";
import { agruparPorTemporada, type ClaveGrupo } from "../lib/temporadas";
import { comoTablaPorDefecto } from "../lib/movil";
import Matriz, { type FilaMatriz } from "./corcho/Matriz";
import type { Index } from "../lib/tipos";

const TOP_N = 24;

interface Celda {
  autor: string;
  epIdx: number;
  fecha: string;
  episodioTitulo: string;
  episodioId: string;
  menciones: number;
}

/** Las 24 autorias mas citadas x episodios, una temporada cada vez. Misma
 * reticula que la matriz de temas: comparten el componente Matriz para que no
 * se separen con el tiempo. */
export default function MatrizAutorEpisodio() {
  const filtro = useStore(filtro$);
  const [index, setIndex] = useState<Index | null>(null);
  const [comoTabla, setComoTabla] = useState(false);
  const [grupoActivo, setGrupoActivo] = useState<ClaveGrupo>("6");

  useEffect(() => {
    cargarIndex().then(setIndex);
  }, []);

  // se calcula en cliente, tras montar: si se metiera en el useState inicial
  // (window.matchMedia) el servidor renderizaria "false" (SSR no ve window) y
  // el cliente "true" en movil, un mismatch que React rompe con el error 418
  useEffect(() => {
    if (comoTablaPorDefecto()) setComoTabla(true);
  }, []);

  const { filas, grupos, celdasMapa, maxValor, total, celdas } = useMemo(() => {
    if (!index)
      return {
        filas: [] as FilaMatriz[],
        grupos: [],
        celdasMapa: new Map<string, number>(),
        maxValor: 1,
        total: 0,
        celdas: [] as Celda[],
      };

    const idxsFiltrados = filtrarIndices(index, filtro);

    const totalPorAutor = new Map<string, number>();
    for (const i of idxsFiltrados) {
      const autor = index.aut[index.refs[i][1]];
      if (!autor || autor === "sin determinar") continue;
      totalPorAutor.set(autor, (totalPorAutor.get(autor) ?? 0) + 1);
    }
    const top = [...totalPorAutor.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP_N)
      .map(([autor]) => autor);
    const topSet = new Set(top);

    const celdasMapa = new Map<string, number>();
    for (const i of idxsFiltrados) {
      const fila = index.refs[i];
      const autor = index.aut[fila[1]];
      if (!topSet.has(autor)) continue;
      const clave = `${autor}|${fila[0]}`;
      celdasMapa.set(clave, (celdasMapa.get(clave) ?? 0) + 1);
    }
    const maxValor = Math.max(1, ...celdasMapa.values());

    const celdas: Celda[] = [];
    for (const [clave, n] of celdasMapa) {
      const corte = clave.lastIndexOf("|");
      const autor = clave.slice(0, corte);
      const epIdx = Number(clave.slice(corte + 1));
      const ep = index.eps[epIdx];
      celdas.push({ autor, epIdx, fecha: ep[3], episodioTitulo: ep[2], episodioId: ep[0], menciones: n });
    }

    const filas: FilaMatriz[] = top.map((autor) => ({ clave: autor, etiqueta: autor }));

    return { filas, grupos: agruparPorTemporada(index), celdasMapa, maxValor, total: idxsFiltrados.length, celdas };
  }, [index, filtro]);

  return (
    <div className="tarjeta-grafico">
      <div className="cabecera-grafico">
        <div>
          <h2>Matriz de autoría</h2>
          <p className="nota-grafico">
            Las {TOP_N} autorías más citadas, una temporada cada vez. Intensidad en escala raíz. Toca una celda
            para filtrar por esa autoría en ese episodio. {total.toLocaleString("es")} mención(es) con los
            filtros activos.
          </p>
        </div>
        <button type="button" className="faceta" onClick={() => setComoTabla((v) => !v)}>
          {comoTabla ? "Ver matriz" : "Ver como tabla"}
        </button>
      </div>

      {!comoTabla ? (
        index && (
          <Matriz
            filas={filas}
            grupos={grupos}
            grupoActivo={grupoActivo}
            onGrupo={setGrupoActivo}
            eps={index.eps}
            celdas={celdasMapa}
            maxValor={maxValor}
            rotuloFilas="Autoría"
            onCelda={(autor, epIdx) => actualizarFiltro({ autor, episodio: index.eps[epIdx][0] })}
          />
        )
      ) : (
        <div className="contenedor-tabla-scroll">
          <table className="tabla-gemela">
            <thead>
              <tr>
                <th>Autoría</th>
                <th>Episodio</th>
                <th>Fecha</th>
                <th>Menciones</th>
              </tr>
            </thead>
            <tbody>
              {celdas
                .sort((a, b) => b.menciones - a.menciones)
                .map((c, i) => (
                  <tr key={i}>
                    <td>
                      <button type="button" className="enlace-tabla" onClick={() => actualizarFiltro({ autor: c.autor })}>
                        {c.autor}
                      </button>
                    </td>
                    <td>{c.episodioTitulo}</td>
                    <td>{c.fecha}</td>
                    <td>{c.menciones}</td>
                  </tr>
                ))}
              {celdas.length === 0 && (
                <tr>
                  <td colSpan={4} className="nota-grafico">
                    Sin menciones que coincidan con los filtros activos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
