/** Cuantos tipos reciben color categorico propio. El resto se pliega en
 * "otros". Cuatro, no cinco ni seis: sobre el fondo oscuro solo caben cuatro
 * matices distinguibles dentro de la familia rojo-rosa-ciruela del lettering
 * (ver el bloque de paleta en global.css). */
export const MAX_TIPOS = 4;

/** El cubo de "lo que sobra", tal y como viene etiquetado en los datos. No
 * puede recibir color propio aunque su recuento lo coloque entre los cuatro
 * primeros: es el mismo concepto que "otros", y darle ranura propia produce
 * una leyenda con "otro" y "otros" a la vez, que no distingue nada. Con los
 * datos de hoy pasa de verdad: "otro" (280) adelanta a "pelicula" (251). */
const TIPOS_CAJON_DE_SASTRE = new Set(["otro", "otros", "sin determinar", ""]);

export const ETIQUETA_OTROS = "otros";

export interface TiposPlegados {
  /** Los tipos con color propio, de mas citado a menos. */
  tipos: string[];
  /** Suma de todo lo que no recibio color propio. 0 si no sobro nada. */
  otros: number;
}

/** Decide que tipos llevan color y cuantas menciones caen en "otros".
 * Vive aparte del componente a proposito: el reparto de colores se calcula
 * sobre el corpus completo y el recuento de "otros" sobre la porcion
 * filtrada, asi que hay dos llamadas con entradas distintas y la regla tiene
 * que ser exactamente la misma en las dos. */
export function plegarTipos(cuentas: Map<string, number>): TiposPlegados {
  const candidatos = [...cuentas.entries()]
    .filter(([tipo]) => tipo && !TIPOS_CAJON_DE_SASTRE.has(tipo))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"));

  const tipos = candidatos.slice(0, MAX_TIPOS).map(([tipo]) => tipo);
  const conColor = new Set(tipos);

  let otros = 0;
  for (const [tipo, n] of cuentas) {
    if (!conColor.has(tipo)) otros += n;
  }

  return { tipos, otros };
}
