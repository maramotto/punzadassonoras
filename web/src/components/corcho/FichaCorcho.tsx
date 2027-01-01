interface Props {
  titulo: string;
  meta?: string;
  cita?: string;
  href?: string;
  /** Grados de giro. Si no se pasa, sale del titulo: estable entre servidor y
   * cliente (nada de Math.random, que rompe la hidratacion) y distinto por
   * ficha, para que el tablero no parezca una rejilla. */
  giro?: number;
  menuda?: boolean;
}

function giroDesdeTitulo(titulo: string): number {
  let h = 0;
  for (let i = 0; i < titulo.length; i++) h = (h * 31 + titulo.charCodeAt(i)) >>> 0;
  return ((h % 29) - 14) / 10; // -1.4 .. 1.4 grados
}

export default function FichaCorcho({ titulo, meta, cita, href, giro, menuda }: Props) {
  const clase = `ficha-corcho${menuda ? " ficha-corcho--menuda" : ""}`;
  const estilo = { rotate: `${giro ?? giroDesdeTitulo(titulo)}deg` };

  const contenido = (
    <>
      {meta && <span className="ficha-corcho__meta">{meta}</span>}
      <span className="ficha-corcho__titulo">{titulo}</span>
      {cita && <span className="ficha-corcho__cita">«{cita}»</span>}
    </>
  );

  if (href) {
    return (
      <a className={clase} style={estilo} href={href}>
        {contenido}
      </a>
    );
  }
  return (
    <div className={clase} style={estilo}>
      {contenido}
    </div>
  );
}
