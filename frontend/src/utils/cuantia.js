// Cuantía de los procesos (art. 25 CGP): mínima hasta 40 SMLMV, menor entre 40 y 150 SMLMV, mayor sobre 150 SMLMV.
// SMLMV 2026: $1.750.905 (Decreto 1469 de 2025, mantenido por el Decreto transitorio 0159 de 2026).
// Si cambia el salario mínimo, se actualiza solo esta constante.
export const SMLMV = 1750905;
export const LIMITE_MINIMA = 40 * SMLMV; // 70.036.200
export const LIMITE_MENOR = 150 * SMLMV; // 262.635.750

export const RANGOS_CUANTIA = [
  { tipo: "minima", etiqueta: "Mínima cuantía", detalle: "hasta 40 SMLMV" },
  { tipo: "menor", etiqueta: "Menor cuantía", detalle: "más de 40 y hasta 150 SMLMV" },
  { tipo: "mayor", etiqueta: "Mayor cuantía", detalle: "más de 150 SMLMV" },
];

/** Clasifica un valor en COP: devuelve { tipo, etiqueta } o null si no hay un valor mayor que cero. */
export function categoriaCuantia(valor) {
  const v = Number(valor);
  if (!Number.isFinite(v) || v <= 0) return null;
  const tipo = v <= LIMITE_MINIMA ? "minima" : v <= LIMITE_MENOR ? "menor" : "mayor";
  return { tipo, etiqueta: RANGOS_CUANTIA.find((r) => r.tipo === tipo).etiqueta };
}
