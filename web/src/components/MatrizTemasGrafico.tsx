import { useEffect, useMemo, useState } from "react";
import { useStore } from "@nanostores/react";
import { cargarIndex } from "../lib/datos";
import { filtrarIndices, filtro$ } from "../lib/store";
import { agruparPorTemporada, type ClaveGrupo } from "../lib/temporadas";
import { slugificar } from "../lib/slugs";
import { comoTablaPorDefecto } from "../lib/movil";
import Matriz, { type FilaMatriz } from "./corcho/Matriz";
import type { Index } from "../lib/tipos";

interface Celda {
  tema: string;
  epIdx: number;
  episodioTitulo: string;
  episodioId: string;
  fecha: string;
  n: number;
}

/** Matriz temas x episodios de /explorar. Reactiva al store de filtros: se
 * recalcula contra la misma porcion de datos que el resto de graficos.
 *
 * Se pinta UNA temporada cada vez (ver Matriz y matriz.css). Antes eran 37
 * temas x 130 episodios en una sola tabla, que en movil solo se recorria con
 * scroll horizontal. */
export default function MatrizTemasGrafico() {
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

    // Filas ordenadas por primera aparicion, no por frecuencia: asi se ve el
    // podcast abrir temas nuevos con el tiempo.
    const primeraAparicion = new Map<number, string>();
    for (const ep of index.eps) {
      for (const t of ep[7]) {
        if (!primeraAparicion.has(t)) primeraAparicion.set(t, ep[3]);
      }
    }
    const filas: FilaMatriz[] = index.temas
      .map((tema, i) => ({ tema, i }))
      .sort((a, b) => (primeraAparicion.get(a.i) ?? "").localeCompare(primeraAparicion.get(b.i) ?? ""))
      .map(({ tema }) => ({ clave: tema, etiqueta: tema, href: `/tema/${slugificar(tema)}` }));

    const idxsFiltrados = filtrarIndices(index, filtro);
    const celdasMapa = new Map<string, number>();
    for (const i of idxsFiltrados) {
      const fila = index.refs[i];
      const ep = index.eps[fila[0]];
      for (const t of ep[7]) {
        const clave = `${index.temas[t]}|${fila[0]}`;
        celdasMapa.set(clave, (celdasMapa.get(clave) ?? 0) + 1);
      }
    }
    const maxValor = Math.max(1, ...celdasMapa.values());

    const celdas: Celda[] = [];
    for (const [clave, n] of celdasMapa) {
      const corte = clave.lastIndexOf("|");
      const tema = clave.slice(0, corte);
      const epIdx = Number(clave.slice(corte + 1));
      const ep = index.eps[epIdx];
      celdas.push({ tema, epIdx, episodioTitulo: ep[2], episodioId: ep[0], fecha: ep[3], n });
    }

    return {
      filas,
      grupos: agruparPorTemporada(index),
      celdasMapa,
      maxValor,
      total: idxsFiltrados.length,
      celdas,
    };
  }, [index, filtro]);

  return (
    <div className="tarjeta-grafico">
      <div className="cabecera-grafico">
        <div>
          <h2>Matriz de temas</h2>
          <p className="nota-grafico">
            {index?.temas.length ?? 0} temas, una temporada cada vez. Filas ordenadas por primera aparición.
            Intensidad en escala raíz. {total.toLocaleString("es")} mención(es) con los filtros activos.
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
            rotuloFilas="Tema"
            hrefCelda={(_, epIdx) => `/episodio/${index.eps[epIdx][0]}`}
          />
        )
      ) : (
        <div className="contenedor-tabla-scroll">
          <table className="tabla-gemela">
            <thead>
              <tr>
                <th>Tema</th>
                <th>Episodio</th>
                <th>Fecha</th>
                <th>Menciones</th>
              </tr>
            </thead>
            <tbody>
              {celdas
                .sort((a, b) => b.n - a.n)
                .map((c, i) => (
                  <tr key={i}>
                    <td>
                      <a className="enlace-tabla" href={`/tema/${slugificar(c.tema)}`}>
                        {c.tema}
                      </a>
                    </td>
                    <td>
                      <a className="enlace-tabla" href={`/episodio/${c.episodioId}`}>
                        {c.episodioTitulo}
                      </a>
                    </td>
                    <td>{c.fecha}</td>
                    <td>{c.n}</td>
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
