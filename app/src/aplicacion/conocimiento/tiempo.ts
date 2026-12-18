/** Texto corto de «cuándo» para las tarjetas de notas («hace 2 h», «ayer», «lunes»). */

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

const diaSemana = new Intl.DateTimeFormat("es", { weekday: "long" });
const fechaCorta = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });
const fechaConAnio = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function inicioDelDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/** Quita el punto que algunos motores ponen al mes abreviado («dic.»). */
function sinPunto(texto: string): string {
  return texto.replace(/\./g, "");
}

export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  const diferencia = ahora.getTime() - fecha.getTime();
  if (diferencia < MINUTO) return "hace un momento";

  const hoy = inicioDelDia(ahora);
  if (fecha >= hoy) {
    if (diferencia < HORA) return `hace ${Math.floor(diferencia / MINUTO)} min`;
    return `hace ${Math.floor(diferencia / HORA)} h`;
  }

  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1);
  if (fecha >= ayer) return "ayer";

  const lunes = new Date(
    hoy.getFullYear(),
    hoy.getMonth(),
    hoy.getDate() - ((hoy.getDay() + 6) % 7),
  );
  if (fecha >= lunes) return diaSemana.format(fecha);

  const formato = fecha.getFullYear() === ahora.getFullYear() ? fechaCorta : fechaConAnio;
  return sinPunto(formato.format(fecha)).replace(/ de /g, " ");
}
