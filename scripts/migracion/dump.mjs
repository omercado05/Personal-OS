// Parser mínimo de dumps de mysqldump (formato por defecto: extended-insert).
// No ejecuta SQL: solo extrae columnas (del CREATE TABLE) y filas (de los INSERT).

const ESCAPES = {
  "0": "\0",
  b: "\b",
  n: "\n",
  r: "\r",
  t: "\t",
  Z: "\x1a",
  "'": "'",
  '"': '"',
  "\\": "\\",
};

/**
 * Parsea la lista de tuplas de un INSERT: `(1,'a',NULL),(2,'b',3.5)`.
 * Devuelve un arreglo de arreglos con los valores (string | number | null).
 * Los enteros grandes que no caben en Number se devuelven como string.
 */
export function parsearValores(texto) {
  const filas = [];
  let i = 0;
  const n = texto.length;

  const saltarEspacios = () => {
    while (i < n && /\s/.test(texto[i])) i++;
  };

  while (i < n) {
    saltarEspacios();
    if (i >= n || texto[i] === ";") break;
    if (texto[i] === ",") {
      i++;
      continue;
    }
    if (texto[i] !== "(") {
      throw new Error(`Se esperaba '(' en la posición ${i}`);
    }
    i++;
    const fila = [];
    for (;;) {
      saltarEspacios();
      const c = texto[i];
      if (c === "'") {
        i++;
        let valor = "";
        for (;;) {
          if (i >= n) throw new Error("Cadena sin cerrar en el dump");
          const ch = texto[i];
          if (ch === "\\") {
            const sig = texto[i + 1];
            valor += sig in ESCAPES ? ESCAPES[sig] : sig;
            i += 2;
          } else if (ch === "'") {
            if (texto[i + 1] === "'") {
              valor += "'";
              i += 2;
            } else {
              i++;
              break;
            }
          } else {
            valor += ch;
            i++;
          }
        }
        fila.push(valor);
      } else {
        const inicio = i;
        while (i < n && texto[i] !== "," && texto[i] !== ")") i++;
        const crudo = texto.slice(inicio, i).trim();
        fila.push(convertirLiteral(crudo));
      }
      saltarEspacios();
      if (texto[i] === ",") {
        i++;
        continue;
      }
      if (texto[i] === ")") {
        i++;
        break;
      }
      throw new Error(`Carácter inesperado '${texto[i]}' en la posición ${i}`);
    }
    filas.push(fila);
  }
  return filas;
}

function convertirLiteral(crudo) {
  if (/^NULL$/i.test(crudo)) return null;
  if (/^-?\d+$/.test(crudo)) {
    const num = Number(crudo);
    return Number.isSafeInteger(num) ? num : crudo;
  }
  if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(crudo)) return Number(crudo);
  if (/^0x[0-9a-f]*$/i.test(crudo)) return crudo; // binarios: no se esperan en este esquema
  throw new Error(`Literal no reconocido en el dump: ${crudo.slice(0, 40)}`);
}

function separarIdentificadores(lista) {
  return lista.split(",").map((c) => c.trim().replace(/^`|`$/g, ""));
}

/**
 * Parsea el texto completo de un dump.
 * @returns {Map<string, {columnas: string[], filas: object[]}>}
 */
export function parsearDump(texto) {
  const tablas = new Map();
  const lineas = texto.split(/\r?\n/);
  let tablaEnCreacion = null;

  for (const linea of lineas) {
    if (tablaEnCreacion) {
      const col = /^\s*`([^`]+)`\s/.exec(linea);
      if (col) {
        tablas.get(tablaEnCreacion).columnas.push(col[1]);
        continue;
      }
      if (/^\)/.test(linea)) tablaEnCreacion = null;
      continue;
    }

    const create = /^CREATE TABLE `([^`]+)`\s*\(/.exec(linea);
    if (create) {
      tablaEnCreacion = create[1];
      tablas.set(tablaEnCreacion, { columnas: [], filas: [] });
      continue;
    }

    const insert = /^INSERT INTO `([^`]+)`\s*(\(([^)]*)\))?\s*VALUES\s*/.exec(linea);
    if (insert) {
      const nombre = insert[1];
      if (!tablas.has(nombre)) {
        throw new Error(`INSERT en la tabla ${nombre} antes de su CREATE TABLE`);
      }
      const tabla = tablas.get(nombre);
      const columnas = insert[3] ? separarIdentificadores(insert[3]) : tabla.columnas;
      for (const valores of parsearValores(linea.slice(insert[0].length))) {
        if (valores.length !== columnas.length) {
          throw new Error(
            `La tabla ${nombre} tiene ${columnas.length} columnas pero una fila trae ${valores.length} valores`,
          );
        }
        const fila = {};
        columnas.forEach((c, idx) => {
          fila[c] = valores[idx];
        });
        tabla.filas.push(fila);
      }
    }
  }
  return tablas;
}
