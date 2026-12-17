/**
 * Casos de referencia del plegado de texto para la búsqueda.
 *
 * Los usa el test de `fold` (JavaScript) y sirven para comprobar a mano que la
 * función SQL `public.sin_tildes` da el mismo resultado en la base real: ambos
 * lados tienen que coincidir o la búsqueda y los fragmentos resaltados divergen.
 */
export const FOLD_CASES: ReadonlyArray<readonly [entrada: string, esperado: string]> = [
  ["Café", "cafe"],
  ["CAFÉ", "cafe"],
  ["AÑO", "año"],
  ["niño", "niño"],
  ["Pingüino", "pinguino"],
  ["ÁÉÍÓÚ", "aeiou"],
  ["àèìòù âêîôû äëïöü", "aeiou aeiou aeiou"],
  ["Ação", "acao"],
  ["Ýÿ", "yy"],
  ["50%_x", "50%_x"],
];
