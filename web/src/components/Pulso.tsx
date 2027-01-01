import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@nanostores/react";
import { cargarIndex, colorPorTono } from "../lib/datos";
import { actualizarFiltro, etiquetaTemporada, filtrarIndices, filtro$, MINUTO_MAX, normalizarRango } from "../lib/store";
import { agruparPorTemporada } from "../lib/temporadas";
import { comoTablaPorDefecto } from "../lib/movil";
import { slugObra } from "../lib/slugs";
import type { Index } from "../lib/tipos";
import "./corcho/pulso.css";

/** Los grupos que el archivo esta produciendo ahora mismo, marcados en rojo
 * igual que en la matriz y la franja. */
const GRUPOS_AL_DIA = new Set(["6", "Glosas"]);

/** Ancho de cada carril en minutos. Con 90 minutos de escala salen 45
 * casillas por carril: suficiente para que se vea la forma de la
 * distribucion y bastante para que los puntos de una misma casilla se
 * apilen en vez de solaparse. */
const PASO_MIN = 2;

/** Cuantos puntos se apilan como mucho en una casilla. El tope no es
 * estetico: sin el, el minuto 30 de la T4 apila decenas de puntos, la pila
 * se sale del carril y se mete en el de arriba. Cinco puntos de 0.34rem
 * caben dentro de la pista con holgura. Lo que no cabe no se dibuja ni se
 * anuncia con un "+N" -a esta densidad esa cifra es ruido ilegible-: va en
 * el title de la pila, que es donde alguien que quiera el dato exacto lo
 * busca. El total por temporada sigue a la derecha del carril. */
const APILADO_MAX = 5;

interface Punto {
  tono: string;
  minuto: number;
  autor: string;
  obra: string;
  cita: string;
  episodioId: string;
  episodioTitulo: string;
  codigo: string;
}

interface Casilla {
  /** Indice de la casilla dentro del carril, 0..(MINUTO_MAX/PASO_MIN). */
  i: number;
  puntos: Punto[];
}

interface Carril {
  clave: string;
  etiqueta: string;
  rotulo: string;
  alDia: boolean;
  casillas: Casilla[];
  total: number;
}

export default function Pulso() {
  const filtro = useStore(filtro$);
  const [index, setIndex] = useState<Index | null>(null);
  const [comoTabla, setComoTabla] = useState(false);
  // Borrador local de los deslizadores: se mueve con el dedo a 60fps y solo
  // baja al store tras el debounce. Sin esto, cada pixel de arrastre
  // recalcularia las 6.218 menciones y el filtrado de toda la pagina.
  const [borrador, setBorrador] = useState<[number, number]>([0, MINUTO_MAX]);
  const temporizador = useRef<number | null>(null);

  useEffect(() => {
    cargarIndex().then(setIndex);
  }, []);

  // se calcula en cliente, tras montar: window no existe en el servidor y el
  // desajuste entre los dos arboles rompe la hidratacion (error 418 de React)
  useEffect(() => {
    if (comoTablaPorDefecto()) setComoTabla(true);
  }, []);

  // El store manda: si el rango llega por la URL, por un enlace compartido o
  // por "Limpiar filtros", los deslizadores tienen que seguirlo.
  useEffect(() => {
    setBorrador(filtro.rangoMinutos ?? [0, MINUTO_MAX]);
  }, [filtro.rangoMinutos]);

  function moverDeslizador(desde: number, hasta: number) {
    setBorrador([desde, hasta]);
    if (temporizador.current != null) window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => {
      actualizarFiltro({ rangoMinutos: normalizarRango(desde, hasta) });
    }, 150);
  }

  useEffect(() => () => {
    if (temporizador.current != null) window.clearTimeout(temporizador.current);
  }, []);

  const { carriles, total, sinMarca } = useMemo(() => {
    if (!index) return { carriles: [] as Carril[], total: 0, sinMarca: 0 };

    const grupos = agruparPorTemporada(index);
    const porGrupo = new Map<string, Map<number, Punto[]>>(grupos.map((g) => [g.clave, new Map()]));

    const idxs = filtrarIndices(index, filtro);
    let sinMarca = 0;

    for (const i of idxs) {
      const fila = index.refs[i];
      const inicioS = fila[10];
      // Sin marca de tiempo no hay sitio donde pintarla. Son 4 menciones en
      // el archivo de hoy; se dicen en la nota al pie en vez de colocarlas
      // en el minuto 0, que seria un dato inventado.
      if (inicioS == null) {
        sinMarca++;
        continue;
      }
      const ep = index.eps[fila[0]];
      const clave = etiquetaTemporada(ep[5], ep[1]);
      const casillas = porGrupo.get(clave);
      if (!casillas) continue;

      const minuto = inicioS / 60;
      const casilla = Math.min(Math.floor(minuto / PASO_MIN), Math.floor(MINUTO_MAX / PASO_MIN));
      if (!casillas.has(casilla)) casillas.set(casilla, []);
      casillas.get(casilla)!.push({
        tono: index.ton[fila[6]],
        minuto,
        autor: index.aut[fila[1]],
        obra: index.obr[fila[2]],
        cita: fila[11],
        episodioId: ep[0],
        episodioTitulo: ep[2],
        codigo: ep[1],
      });
    }

    const carriles: Carril[] = grupos.map((g) => {
      const casillasMapa = porGrupo.get(g.clave)!;
      const casillas: Casilla[] = [...casillasMapa.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([i, puntos]) => ({ i, puntos }));
      return {
        clave: g.clave,
        etiqueta: g.etiqueta,
        rotulo: g.clave === "Glosas" ? "Glosas" : g.clave === "Especial" ? "Esp." : `T${g.clave}`,
        alDia: GRUPOS_AL_DIA.has(g.clave),
        casillas,
        total: casillas.reduce((a, c) => a + c.puntos.length, 0),
      };
    });

    return { carriles, total: idxs.length, sinMarca };
  }, [index, filtro]);

  const conMarca = total - sinMarca;
  const hayRecorte = filtro.rangoMinutos != null;

  /** Las filas de la tabla gemela: una por mencion situada, de la mas
   * temprana a la mas tardia, que es el orden en que se leen los carriles. */
  const filasTabla = useMemo(
    () =>
      carriles
        .flatMap((c) => c.casillas.flatMap((k) => k.puntos.map((p) => ({ ...p, grupo: c.etiqueta }))))
        .sort((a, b) => a.minuto - b.minuto)
        .slice(0, 400),
    [carriles],
  );

  return (
    <div className="tarjeta-grafico">
      <div className="cabecera-grafico">
        <div>
          <h2>Pulso del episodio</h2>
          <p className="nota-grafico">
            En que minuto se cita, temporada a temporada. Cada punto es una mención, colocada por su
            marca de tiempo; la forma y el color dicen el tono.{" "}
            {conMarca.toLocaleString("es")} mención(es) situadas con los filtros activos
            {sinMarca > 0 && <> · {sinMarca} sin marca de tiempo, fuera del gráfico</>}.
          </p>
        </div>
        <button type="button" className="faceta" onClick={() => setComoTabla((v) => !v)}>
          {comoTabla ? "Ver pulso" : "Ver como tabla"}
        </button>
      </div>

      <div className="pulso__rango">
        <label className="pulso__campo">
          <span>Desde el minuto</span>
          <input
            type="range"
            min={0}
            max={MINUTO_MAX}
            step={1}
            value={borrador[0]}
            onChange={(e) => moverDeslizador(Number(e.target.value), borrador[1])}
          />
        </label>
        <label className="pulso__campo">
          <span>Hasta el minuto</span>
          <input
            type="range"
            min={0}
            max={MINUTO_MAX}
            step={1}
            value={borrador[1]}
            onChange={(e) => moverDeslizador(borrador[0], Number(e.target.value))}
          />
        </label>
        <p className="pulso__lectura" aria-live="polite">
          {hayRecorte ? (
            <>
              Minutos <strong>{borrador[0]}</strong> a <strong>{borrador[1]}</strong>
              <button
                type="button"
                className="pulso__quitar"
                onClick={() => actualizarFiltro({ rangoMinutos: null })}
              >
                quitar recorte
              </button>
            </>
          ) : (
            <>Episodio entero, minutos 0 a {MINUTO_MAX}</>
          )}
        </p>
      </div>

      {!comoTabla ? (
        <>
          {conMarca === 0 ? (
            <p className="nota-grafico">
              Ninguna mención con marca de tiempo coincide con los filtros activos.
            </p>
          ) : (
            <ol className="pulso" aria-label="Menciones por minuto y temporada">
              {carriles.map((c) => (
                <li key={c.clave} className="pulso__carril" data-aldia={c.alDia ? "si" : "no"}>
                  <span className="pulso__rotulo" title={c.etiqueta}>
                    {c.rotulo}
                  </span>
                  <span className="pulso__pista">
                    {c.casillas.map((k) => (
                      <span
                        key={k.i}
                        className="pulso__casilla"
                        data-saturada={k.puntos.length > APILADO_MAX ? "si" : "no"}
                        style={{ left: `${(k.i * PASO_MIN * 100) / MINUTO_MAX}%` }}
                        title={`${c.etiqueta} · minutos ${k.i * PASO_MIN}-${k.i * PASO_MIN + PASO_MIN} · ${k.puntos.length} mención(es)`}
                      >
                        {k.puntos.slice(0, APILADO_MAX).map((p, j) => (
                          <span
                            key={j}
                            className="punto-tono pulso__punto"
                            data-tono={p.tono}
                            style={{ "--color-punto": colorPorTono(p.tono) } as React.CSSProperties}
                            title={`${c.etiqueta} · ${p.codigo} · minuto ${Math.floor(p.minuto)} · ${p.tono} · ${p.autor}${p.obra ? `, ${p.obra}` : ""}`}
                          />
                        ))}
                      </span>
                    ))}
                    {c.total === 0 && <span className="pulso__carril-vacio">sin menciones</span>}
                  </span>
                  <span className="pulso__total">{c.total.toLocaleString("es")}</span>
                </li>
              ))}
            </ol>
          )}

          <div className="pulso__ejes" aria-hidden="true">
            {[0, 15, 30, 45, 60, 75, 90].map((m) => (
              <span key={m} style={{ left: `${(m * 100) / MINUTO_MAX}%` }}>
                {m}′
              </span>
            ))}
          </div>

          <ul className="pulso__leyenda">
            {["entusiasta", "ambivalente", "neutro", "crítico"].map((t) => (
              <li key={t}>
                <span
                  aria-hidden="true"
                  className="punto-tono"
                  data-tono={t}
                  style={{ "--color-punto": colorPorTono(t) } as React.CSSProperties}
                />
                {t}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="contenedor-tabla-scroll">
          <table className="tabla-gemela">
            <thead>
              <tr>
                <th>Minuto</th>
                <th>Temporada</th>
                <th>Episodio</th>
                <th>Obra</th>
                <th>Tono</th>
              </tr>
            </thead>
            <tbody>
              {filasTabla.map((f, i) => (
                <tr key={i}>
                  <td>{Math.floor(f.minuto)}′</td>
                  <td>{f.grupo}</td>
                  <td>
                    <a className="enlace-tabla" href={`/episodio/${f.episodioId}`}>
                      {f.codigo || f.episodioTitulo}
                    </a>
                  </td>
                  <td>
                    {f.obra ? (
                      <a className="enlace-tabla" href={`/obra/${slugObra(f.autor, f.obra)}`}>
                        {f.obra}
                      </a>
                    ) : (
                      f.autor
                    )}
                  </td>
                  <td>{f.tono}</td>
                </tr>
              ))}
              {filasTabla.length === 0 && (
                <tr>
                  <td colSpan={5} className="nota-grafico">
                    Ninguna mención con marca de tiempo coincide con los filtros activos.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          {conMarca > filasTabla.length && (
            <p className="nota-grafico">
              Se listan las {filasTabla.length} primeras de {conMarca.toLocaleString("es")}. Afina los
              filtros o usa la tabla completa del final de la página.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
