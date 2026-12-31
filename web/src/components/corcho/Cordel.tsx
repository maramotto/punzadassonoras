interface Props {
  orientacion?: "vertical" | "horizontal";
}

/** El hilo rojo entre dos fichas: de un episodio a la obra que cita. Es
 * decorativo —la relacion ya esta dicha en el texto de las fichas— asi que
 * se oculta a los lectores de pantalla. */
export default function Cordel({ orientacion = "vertical" }: Props) {
  if (orientacion === "horizontal") {
    return (
      <svg className="cordel cordel--horizontal" viewBox="0 0 40 16" aria-hidden="true" focusable="false">
        <path
          d="M1 5 C 10 13, 30 13, 39 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg className="cordel cordel--vertical" viewBox="0 0 24 28" aria-hidden="true" focusable="false">
      <path
        d="M12 0 C 6 9, 18 19, 12 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
