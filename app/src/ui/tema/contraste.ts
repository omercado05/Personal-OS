/**
 * Ratio de contraste WCAG 2.x entre dos colores hex (#RGB o #RRGGBB).
 * Devuelve un valor entre 1 y 21; AA para texto normal exige 4.5 o más.
 */
export function contraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  const [claro, oscuro] = la >= lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (oscuro + 0.05);
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Luminancia relativa según la definición de WCAG (canales sRGB linealizados). */
function luminancia(color: string): number {
  if (!HEX.test(color)) {
    throw new Error(`Color hex no válido: ${color}`);
  }
  let hex = color.slice(1);
  if (hex.length === 3) {
    hex = [...hex].map((c) => c + c).join("");
  }
  const [r, g, b] = [0, 2, 4].map((i) => lineal(parseInt(hex.slice(i, i + 2), 16) / 255)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function lineal(canal: number): number {
  return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
}
