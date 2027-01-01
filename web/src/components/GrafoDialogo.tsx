import { useEffect, useMemo, useState } from "react";
import { actualizarFiltro } from "../lib/store";
import { cargarIndex } from "../lib/datos";
import { slugObra } from "../lib/slugs";
import { analizarDialogo, TAMANIO_MINIMO_COMPONENTE } from "../lib/dialogo";
import FichaCorcho from "./corcho/FichaCorcho";
import Cordel from "./corcho/Cordel";
import "./corcho/dialogo.css";
import type { Dialogo } from "../lib/tipos";

/** Las obras en dialogo, como tableros de corcho navegables.
 *
 * Antes esto era un lienzo de fuerza (sigma.js + ForceAtlas2) sobre los ~430
 * nodos de golpe. En un movil era inservible: nodos de dos pixeles, etiquetas
 * superpuestas y zoom a dos dedos sobre un canvas que no responde al teclado.
 *
 * Ahora se entra por una obra y se ve con quien dialoga, que es la pregunta
 * que el grafico contesta de verdad. Tocar una vecina recentra el tablero en
 * ella, asi que el grupo se recorre a saltos en vez de mirarse entero. El
 * gigante tiene 305 obras y ningun tablero puede ensenarlas a la vez; esto no
 * lo intenta. */
export default function GrafoDialogo() {
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [comoTabla, setComoTabla] = useState(false);
  const [iComponente, setIComponente] = useState(0);
  const [centro, setCentro] = useState<number | null>(null);
  const [mapaAutorPorObra, setMapaAutorPorObra] = useState<Map<string, string> | null>(null);

  useEffect(() => {
    fetch("/data/dialogo.json")
      .then((r) => r.json())
      .then(setDialogo);
    // dialogo.json solo trae el titulo de la obra; la ficha /obra/[slug]
    // necesita autoria. Se queda con la primera autoria vista por titulo.
    cargarIndex().then((index) => {
      const mapa = new Map<string, string>();
      for (const fila of index.refs) {
        const obra = index.obr[fila[2]];
        const autor = index.aut[fila[1]];
        if (obra && autor && autor !== "sin determinar" && !mapa.has(obra)) mapa.set(obra, autor);
      }
      setMapaAutorPorObra(mapa);
    });
  }, []);

  const mapa = useMemo(() => (dialogo ? analizarDialogo(dialogo) : null), [dialogo]);

  if (!dialogo || !mapa) {
    return (
      <div className="tarjeta-grafico">
        <p aria-live="polite">Cargando obras en diálogo…</p>
      </div>
    );
  }

  const componente = mapa.componentes[iComponente];
  const idxCentro = centro ?? componente.centroPorDefecto;
  const nodoCentro = dialogo.nodes[idxCentro];
  const vecinas = mapa.vecinasPorIdx.get(idxCentro) ?? [];
  const autorCentro = mapaAutorPorObra?.get(nodoCentro.titulo);

  // las del grupo que no son ni el centro ni vecinas suyas: se llega a ellas
  // de un salto, sin tener que adivinar el camino
  const resto = componente.idxs
    .filter((i) => i !== idxCentro && !vecinas.some((v) => v.idx === i))
    .slice(0, 24);

  function irA(idx: number) {
    setCentro(idx);
    actualizarFiltro({ obra: dialogo!.nodes[idx].titulo });
  }

  function cambiarComponente(i: number) {
    setIComponente(i);
    setCentro(null);
  }

  return (
    <div className="tarjeta-grafico">
      <div className="cabecera-grafico">
        <div>
          <h2>Obras en diálogo</h2>
          <p className="nota-grafico">
            {mapa.obrasDibujadas} obras repartidas en {mapa.componentes.length} grupos de{" "}
            {TAMANIO_MINIMO_COMPONENTE} obras o más. Quedan fuera {mapa.gruposSueltos} grupos sueltos de dos o
            tres obras ({mapa.obrasSueltas} obras). Toca una obra para ver con quién dialoga.
          </p>
        </div>
        <button type="button" className="faceta" onClick={() => setComoTabla((v) => !v)}>
          {comoTabla ? "Ver tableros" : "Ver como tabla"}
        </button>
      </div>

      {!comoTabla ? (
        <>
          <div className="dialogo__grupos">
            {mapa.componentes.map((c, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={i === iComponente}
                aria-label={`Grupo ${i + 1}, ${c.tamanio} obras`}
                className="faceta dialogo__grupo"
                onClick={() => cambiarComponente(i)}
              >
                {i + 1} <span className="dialogo__grupo-n">{c.tamanio}</span>
              </button>
            ))}
          </div>

          <p className="nota-grafico dialogo__situacion">
            Grupo {iComponente + 1} de {mapa.componentes.length} · {componente.tamanio} obras
          </p>

          <div className="dialogo__tablero corcho">
            <FichaCorcho
              titulo={nodoCentro.titulo}
              meta={`${nodoCentro.menciones} mención(es)${autorCentro ? ` · ${autorCentro}` : ""} · dialoga con ${vecinas.length} obra(s)`}
            />
            {autorCentro && (
              <a className="enlace-tabla dialogo__ficha-obra" href={`/obra/${slugObra(autorCentro, nodoCentro.titulo)}`}>
                Ver ficha de la obra →
              </a>
            )}

            {vecinas.length > 0 && (
              <>
                <Cordel orientacion="vertical" />
                <ul className="dialogo__vecinas">
                  {vecinas.map((v) => (
                    <li key={v.idx}>
                      <button type="button" className="dialogo__vecina" onClick={() => irA(v.idx)}>
                        <FichaCorcho
                          menuda
                          titulo={v.titulo}
                          meta={`${v.peso} coocurrencia(s) · toca para centrar`}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          {resto.length > 0 && (
            <div className="dialogo__resto">
              <p className="nota-grafico">Otras obras de este grupo:</p>
              <div className="dialogo__saltos">
                {resto.map((i) => (
                  <button key={i} type="button" className="faceta" onClick={() => irA(i)}>
                    {dialogo.nodes[i].titulo}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="contenedor-tabla-scroll">
          <table className="tabla-gemela">
            <thead>
              <tr>
                <th>Obra A</th>
                <th>Obra B</th>
                <th>Coocurrencias</th>
              </tr>
            </thead>
            <tbody>
              {dialogo.edges
                .filter(
                  ([a, b]) =>
                    dialogo.nodes[a].componente >= TAMANIO_MINIMO_COMPONENTE &&
                    dialogo.nodes[b].componente >= TAMANIO_MINIMO_COMPONENTE,
                )
                .map(([a, b, peso], i) => (
                  <tr key={i}>
                    <td>
                      <button
                        type="button"
                        className="enlace-tabla"
                        onClick={() => actualizarFiltro({ obra: dialogo.nodes[a].titulo })}
                      >
                        {dialogo.nodes[a].titulo}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="enlace-tabla"
                        onClick={() => actualizarFiltro({ obra: dialogo.nodes[b].titulo })}
                      >
                        {dialogo.nodes[b].titulo}
                      </button>
                    </td>
                    <td>{peso}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
