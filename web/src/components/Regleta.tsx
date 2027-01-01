import { useState } from "react";
import { enlaceYoutube, minutoLegible } from "../lib/datos";

export interface MarcaRegleta {
  inicioS: number;
  tono: string;
  cita: string;
}

interface Props {
  duracionS: number;
  codigo: string;
  videoId: string;
  marcas: MarcaRegleta[];
  /** version en miniatura para las tarjetas de episodio del buscador */
  compacta?: boolean;
}

/** Una calle por tono. El tono NO puede ir solo en el color: los cuatro
 * --color-tono-* viven en la misma familia de matiz que los categoricos y se
 * distinguen por luminosidad, asi que necesitan un canal redundante (ver el
 * bloque de paleta en global.css).
 *
 * El canal habitual es la forma de .punto-tono -relleno / anillo / medio
 * relleno-, pero aqui no cabe: el peor episodio (4x13) tiene 96 marcas y la
 * mediana 49, asi que a 340px toca una marca cada 3.5px. Un circulo de 6px a
 * esa densidad no es una chincheta, es una mancha. El canal que SI sobrevive
 * a 3px de ancho es la posicion: cada tono tiene su calle, que ademas separa
 * visualmente los grupos y deja ver de un vistazo donde se concentra lo
 * critico. La forma canonica de cada tono vive en la leyenda, debajo. */
const CALLES = [
  { tono: "entusiasta", etiqueta: "entusiasta" },
  { tono: "ambivalente", etiqueta: "ambivalente" },
  { tono: "neutro", etiqueta: "neutro" },
  { tono: "crítico", etiqueta: "crítico" },
] as const;

const VAR_TONO: Record<string, string> = {
  entusiasta: "var(--color-tono-entusiasta)",
  ambivalente: "var(--color-tono-ambivalente)",
  neutro: "var(--color-tono-neutro)",
  crítico: "var(--color-tono-critico)",
};

function calleDe(tono: string): number {
  const i = CALLES.findIndex((c) => c.tono === tono);
  return i === -1 ? CALLES.length - 2 : i; // sin tono reconocido -> calle neutra
}

export default function Regleta({ duracionS, codigo, videoId, marcas, compacta = false }: Props) {
  const [copiado, setCopiado] = useState<number | null>(null);

  async function activar(marca: MarcaRegleta) {
    const enlace = enlaceYoutube(videoId, marca.inicioS);
    if (enlace) {
      window.open(enlace, "_blank", "noopener,noreferrer");
      return;
    }
    const texto = `${codigo || "?"} · ${minutoLegible(marca.inicioS)}`;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(marca.inicioS);
      setTimeout(() => setCopiado((actual) => (actual === marca.inicioS ? null : actual)), 1500);
    } catch {
      // portapapeles no disponible (contexto no seguro, permiso denegado...):
      // no hay nada mas que hacer, la marca sigue siendo visible e informativa.
    }
  }

  // En miniatura no caben cuatro calles (12px de alto), y media calle de 3px
  // no se lee. Antes de codificar el tono en color solo -que es justo lo que
  // la paleta prohibe-, la miniatura no lo codifica: pinta la silueta del
  // episodio en tinta neutra y deja el tono para la regleta completa.
  if (compacta) {
    return (
      <div
        className="regleta regleta--compacta"
        role="img"
        aria-label={`Silueta del episodio${codigo ? " " + codigo : ""}: ${marcas.length} menciones`}
      >
        {marcas.map((marca, i) => (
          <span
            key={`${marca.inicioS}-${i}`}
            className="regleta__marca regleta__marca--muda"
            style={{ left: `${duracionS ? (marca.inicioS / duracionS) * 100 : 0}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="regleta-bloque">
      <div
        className="regleta"
        role="group"
        aria-label={`Línea de tiempo del episodio${codigo ? " " + codigo : ""}, ${marcas.length} menciones`}
        style={{ "--calles": CALLES.length } as React.CSSProperties}
      >
        {CALLES.map((c, i) => (
          <span key={c.tono} className="regleta__calle" style={{ "--calle": i } as React.CSSProperties} aria-hidden="true" />
        ))}

        {marcas.map((marca, i) => {
          const posicion = duracionS ? (marca.inicioS / duracionS) * 100 : 0;
          const esCopiado = copiado === marca.inicioS;
          return (
            <button
              key={`${marca.inicioS}-${i}`}
              type="button"
              className="regleta__marca"
              data-tono={marca.tono}
              onClick={() => activar(marca)}
              title={`${minutoLegible(marca.inicioS)} · ${marca.tono} — ${marca.cita}`}
              aria-label={`${minutoLegible(marca.inicioS)}, tono ${marca.tono} — ${marca.cita}`}
              style={
                {
                  left: `${posicion}%`,
                  "--calle": calleDe(marca.tono),
                  "--color-marca": esCopiado ? "var(--color-acento)" : VAR_TONO[marca.tono] ?? VAR_TONO.neutro,
                } as React.CSSProperties
              }
            />
          );
        })}
      </div>

      <ul className="regleta__leyenda">
        {CALLES.map((c) => (
          <li key={c.tono}>
            <span
              aria-hidden="true"
              className="punto-tono"
              data-tono={c.tono}
              style={{ "--color-punto": VAR_TONO[c.tono] } as React.CSSProperties}
            />
            {c.etiqueta}
          </li>
        ))}
      </ul>

      {copiado != null && (
        <span aria-live="polite" className="regleta__aviso">
          copiado al portapapeles
        </span>
      )}
    </div>
  );
}
