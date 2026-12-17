/**
 * Chart.js para «Tu actividad». Se registran solo los controladores, elementos, escalas y
 * plugins que usan los tres gráficos (barras, dona y líneas): importar `chart.js/auto`
 * arrastraría todos los tipos y engordaría el bundle. Este archivo solo lo importa
 * `TuActividad.vue`, que «Hoy» carga en diferido, así que Chart.js queda fuera del chunk
 * principal.
 */
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartOptions,
  type ChartType,
} from "chart.js";

import type { NivelAnimacion } from "../animacion/preferencia";

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  DoughnutController,
  ArcElement,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
);

export { Chart };

/**
 * Chart.js pinta en canvas y no entiende `var(--x)`: se lee el valor real del token. Así los
 * gráficos siguen a `tokens.css` sin copiar los colores.
 */
export function colorToken(nombre: string): string {
  const valor =
    typeof document === "undefined"
      ? ""
      : getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  // Sin valor (tokens.css aún no aplicado, o jsdom): un gris neutro y no un hex suelto.
  return valor || "gray";
}

/** `#rrggbb` + transparencia (0..1). Si el color no es hex de 6 cifras, se deja igual. */
export function conAlfa(color: string, alfa: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const canal = Math.round(Math.min(1, Math.max(0, alfa)) * 255);
  return `${color}${canal.toString(16).padStart(2, "0")}`;
}

/** Un color por estado de proyecto, en el orden del dominio (idea → archivado). */
export const COLORES_ESTADO: Record<string, string> = {
  idea: "--notas",
  planning: "--modulo-5",
  in_progress: "--proyectos",
  paused: "--tareas",
  completed: "--modulo-6",
  archived: "--tenue",
};

/** Duración del dibujo inicial según la preferencia «Animaciones»; en «mínimas», nada. */
export function animacionGrafico(nivel: NivelAnimacion): false | { duration: number } {
  if (nivel === "minimas") return false;
  return { duration: nivel === "completas" ? 900 : 400 };
}

/**
 * Opciones comunes: tipografía Manrope, texto tenue, tooltip de panel y la leyenda abajo o
 * escondida (las barras no la necesitan: tienen una sola serie y título propio).
 */
export function opcionesBase<T extends ChartType>(
  nivel: NivelAnimacion,
  leyenda: "bottom" | false,
): ChartOptions<T> {
  const tenue = colorToken("--tenue");
  Chart.defaults.font.family = "Manrope, system-ui, sans-serif";
  Chart.defaults.font.size = 12;
  Chart.defaults.color = tenue;
  const opciones: ChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: animacionGrafico(nivel),
    plugins: {
      legend: leyenda
        ? {
            position: leyenda,
            labels: { color: tenue, boxWidth: 10, boxHeight: 10, usePointStyle: true },
          }
        : { display: false },
      tooltip: {
        backgroundColor: colorToken("--panel"),
        borderColor: colorToken("--linea"),
        borderWidth: 1,
        titleColor: colorToken("--texto"),
        bodyColor: colorToken("--texto"),
        padding: 10,
      },
    },
  };
  // Lo común vale para cualquier tipo; el cast evita repetir la construcción por tipo.
  return opciones as ChartOptions<T>;
}
