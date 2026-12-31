import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@nanostores/react";
import {
  actualizarFiltro,
  alternarValor,
  contarFacetasActivas,
  etiquetaTemporada,
  FACETAS,
  filtrarIndices,
  filtro$,
  hayFiltrosActivos,
  limpiarFiltro,
  mencionesPorAutor,
  normalizarBusqueda,
  opcionesDe,
} from "../../lib/store";
import type { Index } from "../../lib/tipos";
import "./cajon.css";

interface Props {
  abierto: boolean;
  /** Se invoca tanto desde el boton de cerrar como desde el evento `close`
   * nativo (Escape, clic en el backdrop). El padre devuelve el foco. */
  onCerrar: () => void;
  index: Index | null;
}

/** Las ocho facetas en una bandeja a pantalla completa, para pantallas donde
 * los popovers de escritorio no caben. Es un <dialog> nativo a proposito:
 * la trampa de foco, el cierre con Escape y la inercia del fondo vienen del
 * navegador, no de codigo nuestro que habria que mantener. */
export default function CajonFiltros({ abierto, onCerrar, index }: Props) {
  const filtro = useStore(filtro$);
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const [consultaAutor, setConsultaAutor] = useState("");
  const [consultaEpisodio, setConsultaEpisodio] = useState("");

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  // Escape y clic en el backdrop disparan `close` sin pasar por nuestro boton:
  // hay que enterarse para que el estado del padre no se quede desincronizado.
  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    const alCerrar = () => onCerrar();
    dialogo.addEventListener("close", alCerrar);
    return () => dialogo.removeEventListener("close", alCerrar);
  }, [onCerrar]);

  // showModal() deja el fondo inerte para el teclado y el puntero, pero no
  // impide que el scroll se encadene al body en iOS.
  useEffect(() => {
    if (!abierto) return;
    const previo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previo;
    };
  }, [abierto]);

  const total = index?.refs.length ?? 0;
  const activos = index ? filtrarIndices(index, filtro).length : total;

  const sugerenciasAutor = useMemo(() => {
    if (!index) return [];
    const conteo = mencionesPorAutor(index);
    const q = normalizarBusqueda(consultaAutor);
    const candidatos = q
      ? [...conteo.keys()].filter((a) => normalizarBusqueda(a).includes(q))
      : [...conteo.keys()];
    return candidatos.sort((a, b) => conteo.get(b)! - conteo.get(a)!).slice(0, 20);
  }, [index, consultaAutor]);

  const sugerenciasEpisodio = useMemo(() => {
    if (!index) return [];
    const temporadaSet = new Set(filtro.temporada);
    const q = normalizarBusqueda(consultaEpisodio);
    let candidatos = index.eps;
    if (temporadaSet.size) {
      candidatos = candidatos.filter((ep) => temporadaSet.has(etiquetaTemporada(ep[5], ep[1])));
    }
    if (q) {
      candidatos = candidatos.filter(
        (ep) => normalizarBusqueda(ep[2]).includes(q) || normalizarBusqueda(ep[1]).includes(q),
      );
    }
    return [...candidatos].sort((a, b) => b[3].localeCompare(a[3])).slice(0, 40);
  }, [index, consultaEpisodio, filtro.temporada]);

  const episodioActual = filtro.episodio ? index?.eps.find((e) => e[0] === filtro.episodio) : null;
  const nFacetas = contarFacetasActivas(filtro);

  function valoresActivosDe(faceta: (typeof FACETAS)[number]): number {
    if (faceta.tipo === "multi") return filtro[faceta.campo].length;
    return filtro[faceta.campo] != null ? 1 : 0;
  }

  return (
    <dialog ref={dialogoRef} className="cajon" aria-label="Filtros">
      <div className="cajon__cabecera">
        <div>
          <h2 className="cajon__titulo">Filtros</h2>
          <p className="cajon__recuento" aria-live="polite">
            {`${activos.toLocaleString("es")} de ${total.toLocaleString("es")} menciones`}
          </p>
        </div>
        <button type="button" className="cajon__cerrar" onClick={onCerrar} aria-label="Cerrar los filtros">
          ×
        </button>
      </div>

      <div className="cajon__cuerpo">
        {index &&
          FACETAS.map((faceta) => {
            const n = valoresActivosDe(faceta);
            return (
              <details key={faceta.campo} className="cajon__faceta" open={n > 0}>
                <summary>
                  <span>{faceta.etiqueta}</span>
                  {n > 0 && <span className="cajon__marca">{n}</span>}
                </summary>

                {faceta.tipo === "multi" ? (
                  <div className="cajon__opciones">
                    {opcionesDe(index, faceta.campo).map((valor) => (
                      <label key={valor} className="cajon__opcion">
                        <input
                          type="checkbox"
                          checked={filtro[faceta.campo].includes(valor)}
                          onChange={() => alternarValor(faceta.campo, valor)}
                        />
                        <span>{valor}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <ComboCajon
                    etiqueta={faceta.etiqueta}
                    consulta={faceta.campo === "autor" ? consultaAutor : consultaEpisodio}
                    setConsulta={faceta.campo === "autor" ? setConsultaAutor : setConsultaEpisodio}
                    valorActual={
                      faceta.campo === "autor"
                        ? filtro.autor
                        : episodioActual
                          ? `${episodioActual[1] || episodioActual[3]} — ${episodioActual[2]}`
                          : null
                    }
                    onQuitar={() => actualizarFiltro({ [faceta.campo]: null })}
                  >
                    {faceta.campo === "autor"
                      ? sugerenciasAutor.map((autor) => (
                          <button
                            key={autor}
                            type="button"
                            className="opcion-combo"
                            data-activa={autor === filtro.autor}
                            onClick={() => {
                              actualizarFiltro({ autor });
                              setConsultaAutor("");
                            }}
                          >
                            {autor}
                          </button>
                        ))
                      : sugerenciasEpisodio.map((ep) => (
                          <button
                            key={ep[0]}
                            type="button"
                            className="opcion-combo"
                            data-activa={ep[0] === filtro.episodio}
                            onClick={() => {
                              actualizarFiltro({ episodio: ep[0] });
                              setConsultaEpisodio("");
                            }}
                          >
                            {ep[1] || ep[3]} — {ep[2]}
                          </button>
                        ))}
                  </ComboCajon>
                )}
              </details>
            );
          })}
      </div>

      <div className="cajon__pie">
        <button
          type="button"
          className="faceta"
          onClick={limpiarFiltro}
          disabled={!hayFiltrosActivos(filtro)}
        >
          Limpiar {nFacetas > 0 ? `(${nFacetas})` : ""}
        </button>
        <button type="button" className="cajon__aplicar" onClick={onCerrar}>
          Ver {activos.toLocaleString("es")} menciones
        </button>
      </div>
    </dialog>
  );
}

interface ComboProps {
  etiqueta: string;
  consulta: string;
  setConsulta: (s: string) => void;
  valorActual: string | null;
  onQuitar: () => void;
  children: React.ReactNode;
}

function ComboCajon({ etiqueta, consulta, setConsulta, valorActual, onQuitar, children }: ComboProps) {
  return (
    <div className="cajon__combo">
      <input
        type="search"
        aria-label={`Buscar ${etiqueta.toLowerCase()}`}
        placeholder="Escribe para filtrar…"
        value={consulta}
        onChange={(e) => setConsulta(e.target.value)}
        className="cajon__busqueda"
      />
      {valorActual && (
        <button type="button" className="faceta" onClick={onQuitar}>
          Quitar «{valorActual}»
        </button>
      )}
      <div className="cajon__opciones cajon__opciones--lista">{children}</div>
    </div>
  );
}
