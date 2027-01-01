import "./franja.css";
import type { GrupoTemporada } from "../../lib/temporadas";

/** Los dos grupos que la portada y los graficos ponen por delante: es lo que
 * esta pasando ahora. Se marcan en rojo, el color reservado a lo prioritario. */
const DESTACADOS = new Set(["6", "Glosas"]);

interface Props {
  /** Un valor por grupo, en el mismo orden que devuelve agruparPorTemporada. */
  valores: { grupo: GrupoTemporada; n: number }[];
  /** Que cuenta cada barra, para el texto accesible. */
  unidad?: string;
  /** Mensaje cuando no hay nada que pintar. */
  vacio?: string;
}

/** Ocho barras, una por agrupacion de temporada. Sustituye a cualquier
 * grafico que de otro modo necesitaria una columna por episodio: 130 columnas
 * no caben en un movil, ocho si. */
export default function Franja({ valores, unidad = "menciones", vacio }: Props) {
  const max = Math.max(1, ...valores.map((v) => v.n));
  const totalN = valores.reduce((a, v) => a + v.n, 0);

  if (totalN === 0) {
    return (
      <p className="franja__vacio">
        {vacio ?? `Ninguna de las ocho temporadas tiene ${unidad} con los filtros activos.`}
      </p>
    );
  }

  return (
    <ol className="franja" aria-label={`${unidad} por temporada`}>
      {valores.map(({ grupo, n }) => (
        <li
          key={grupo.clave}
          className="franja__col"
          data-destacado={DESTACADOS.has(grupo.clave) ? "si" : "no"}
          data-vacia={n === 0 ? "si" : "no"}
        >
          <span className="franja__cifra">{n.toLocaleString("es")}</span>
          <span className="franja__barra" style={{ height: `${Math.round((n / max) * 100)}%` }}>
            <span className="franja__oculto">
              {grupo.etiqueta}: {n.toLocaleString("es")} {unidad}
            </span>
          </span>
          <span className="franja__rotulo" title={grupo.etiqueta}>
            {grupo.clave === "Glosas" ? "Glosas" : grupo.clave === "Especial" ? "Esp." : `T${grupo.clave}`}
          </span>
        </li>
      ))}
    </ol>
  );
}
