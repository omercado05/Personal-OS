/**
 * Primer plano / segundo plano de la app, para pausar lo que consume batería (el fondo
 * estelar) cuando nadie lo ve.
 *
 * En web basta con `document.visibilitychange`. En Android, el WebView no siempre lo emite
 * al pasar a segundo plano, así que la Tarea 12 registra además los eventos `pause` y
 * `resume` de `@capacitor/app` con `registrarFuenteCiclo()`:
 *
 * ```ts
 * registrarFuenteCiclo((avisar) => {
 *   const pausa = App.addListener("pause", () => avisar(false));
 *   const vuelta = App.addListener("resume", () => avisar(true));
 *   return () => void Promise.all([pausa, vuelta]).then((hs) => hs.forEach((h) => h.remove()));
 * });
 * ```
 *
 * Se hace así (y no importando `@capacitor/app` aquí) porque Capacitor se instala en la T12.
 */

/** Recibe `true` al volver a primer plano y `false` al pasar a segundo plano. */
export type OyenteCiclo = (activa: boolean) => void;
/** Una fuente de eventos de ciclo; devuelve la función que la desconecta. */
export type FuenteCiclo = (avisar: OyenteCiclo) => () => void;

const fuenteVisibilidad: FuenteCiclo = (avisar) => {
  if (typeof document === "undefined") return () => {};
  const oyente = () => avisar(document.visibilityState !== "hidden");
  document.addEventListener("visibilitychange", oyente);
  return () => document.removeEventListener("visibilitychange", oyente);
};

const fuentes = new Set<FuenteCiclo>([fuenteVisibilidad]);
const oyentes = new Set<OyenteCiclo>();
/** Desconexiones de las fuentes activas; solo hay fuentes conectadas si hay oyentes. */
const conexiones = new Map<FuenteCiclo, () => void>();

function avisarATodos(activa: boolean): void {
  oyentes.forEach((o) => o(activa));
}

function conectar(fuente: FuenteCiclo): void {
  if (!conexiones.has(fuente)) conexiones.set(fuente, fuente(avisarATodos));
}

/** Agrega una fuente de eventos (p. ej. `@capacitor/app`). Devuelve cómo quitarla. */
export function registrarFuenteCiclo(fuente: FuenteCiclo): () => void {
  fuentes.add(fuente);
  if (oyentes.size > 0) conectar(fuente);
  return () => {
    fuentes.delete(fuente);
    conexiones.get(fuente)?.();
    conexiones.delete(fuente);
  };
}

/** Indica si la app está a la vista ahora mismo. */
export function appVisible(): boolean {
  return typeof document === "undefined" || document.visibilityState !== "hidden";
}

/** Escucha los cambios de primer/segundo plano. Devuelve la función para dejar de escuchar. */
export function escucharCicloApp(oyente: OyenteCiclo): () => void {
  oyentes.add(oyente);
  fuentes.forEach(conectar);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) {
      conexiones.forEach((desconectar) => desconectar());
      conexiones.clear();
    }
  };
}
