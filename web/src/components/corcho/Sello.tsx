interface Props {
  texto?: string;
}

/** Etiqueta estampada, para marcar lo prioritario (T6 y Las Glosas). Lleva
 * texto de verdad, no solo color: el rojo refuerza, no codifica a solas. */
export default function Sello({ texto = "nuevo" }: Props) {
  return <span className="sello">{texto}</span>;
}
