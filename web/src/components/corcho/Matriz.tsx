import type { CSSProperties } from "react";
import "./matriz.css";
import type { ClaveGrupo, GrupoTemporada } from "../../lib/temporadas";
import type { FilaEpisodio } from "../../lib/tipos";

/** Los grupos que el archivo esta produciendo ahora mismo. Se marcan en rojo
 * en los chips, que es el color reservado a lo prioritario. No es el estado
 * "seleccionado": eso es el violeta de interfaz, y son dos cosas distintas
 * (lo que esta pasando / lo que estas mirando). */
const GRUPOS_AL_DIA: ClaveGrupo[] = ["6", "Glosas"];

export interface FilaMatriz {
  /** Id estable de la fila; es la clave con la que se indexan las celdas. */
  clave: string;
  etiqueta: string;
  /** Enlace de la etiqueta de fila: la pagina del tema o de la autoria. */
  href?: string;
}

interface Props {
  filas: FilaMatriz[];
  grupos: GrupoTemporada[];
  grupoActivo: ClaveGrupo;
  onGrupo: (clave: ClaveGrupo) => void;
  /** index.eps completo: las columnas se resuelven por indice. */
  eps: FilaEpisodio[];
  /** `${fila.clave}|${epIdx}` -> numero de menciones. */
  celdas: Map<string, number>;
  maxValor: number;
  /** Cabecera de la columna de etiquetas: "Tema", "Autoria". */
  rotuloFilas: string;
  hrefCelda?: (claveFila: string, epIdx: number) => string;
  onCelda?: (claveFila: string, epIdx: number) => void;
}

/** Cinco peldanos, los de --color-secuencial-1..5, en escala raiz para que un
 * episodio muy denso no aplaste al resto. La rampa es la documentada en
 * global.css; aqui solo se elige el peldano, los valores viven en el CSS. */
function nivel(n: number, max: number): number {
  if (n <= 0) return 0;
  return Math.min(5, Math.max(1, Math.ceil(Math.sqrt(n / max) * 5)));
}

export default function Matriz({
  filas,
  grupos,
  grupoActivo,
  onGrupo,
  eps,
  celdas,
  maxValor,
  rotuloFilas,
  hrefCelda,
  onCelda,
}: Props) {
  const grupo = grupos.find((g) => g.clave === grupoActivo) ?? grupos[0];
  const columnas = grupo?.epIdxs ?? [];

  const conDatos = columnas.some((epIdx) =>
    filas.some((f) => (celdas.get(`${f.clave}|${epIdx}`) ?? 0) > 0),
  );

  const primero = columnas.length ? eps[columnas[0]] : null;
  const ultimo = columnas.length ? eps[columnas[columnas.length - 1]] : null;

  return (
    <div className="matriz">
      <div className="matriz__grupos" role="group" aria-label="Temporada que se muestra">
        {grupos.map((g) => (
          <button
            key={g.clave}
            type="button"
            className={`faceta matriz__grupo${GRUPOS_AL_DIA.includes(g.clave) ? " matriz__grupo--al-dia" : ""}`}
            aria-pressed={g.clave === grupoActivo}
            onClick={() => onGrupo(g.clave)}
          >
            {g.etiqueta}
            <span className="matriz__cuenta"> {g.epIdxs.length}</span>
          </button>
        ))}
      </div>

      {columnas.length > 0 && primero && ultimo && (
        <p className="matriz__rango">
          {columnas.length} episodio{columnas.length === 1 ? "" : "s"} ·{" "}
          {primero[1] || primero[3]} → {ultimo[1] || ultimo[3]}
        </p>
      )}

      {!conDatos ? (
        <p className="nota-grafico matriz__vacia">
          {grupo?.etiqueta ?? "Esta temporada"} no tiene ninguna mención que coincida con los filtros activos.
          Prueba a quitar alguno, o elige otra temporada arriba.
        </p>
      ) : (
        <table className="matriz__tabla" style={{ "--cols": columnas.length } as CSSProperties}>
          <caption className="matriz__vo">
            Menciones por {rotuloFilas.toLowerCase()} y episodio en {grupo?.etiqueta}
          </caption>
          <thead>
            <tr>
              <th scope="col" className="matriz__esquina">
                {rotuloFilas}
              </th>
              {columnas.map((epIdx) => {
                const ep = eps[epIdx];
                return (
                  <th key={epIdx} scope="col" className="matriz__cabecera-col">
                    <span className="matriz__vo">{ep[1] || ep[2]}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.clave}>
                <th scope="row" className="matriz__etiqueta" title={fila.etiqueta}>
                  {fila.href ? <a href={fila.href}>{fila.etiqueta}</a> : fila.etiqueta}
                </th>
                {columnas.map((epIdx) => {
                  const n = celdas.get(`${fila.clave}|${epIdx}`) ?? 0;
                  const ep = eps[epIdx];
                  const nv = nivel(n, maxValor);

                  if (n === 0) {
                    return <td key={epIdx} className="matriz__celda" data-nivel={0} />;
                  }

                  const rotulo = `${ep[1] || ep[2]} · ${fila.etiqueta} · ${n} mención${n === 1 ? "" : "es"}`;

                  return (
                    <td key={epIdx} className="matriz__celda" data-nivel={nv}>
                      {hrefCelda ? (
                        <a className="matriz__marca" href={hrefCelda(fila.clave, epIdx)} title={rotulo}>
                          <span className="matriz__vo">{rotulo}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="matriz__marca"
                          title={rotulo}
                          onClick={() => onCelda?.(fila.clave, epIdx)}
                        >
                          <span className="matriz__vo">{rotulo}</span>
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
