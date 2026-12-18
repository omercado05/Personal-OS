/**
 * Fuente de primer/segundo plano de Android, con los eventos `pause` y `resume` de
 * `@capacitor/app`. El WebView no siempre emite `visibilitychange` al pasar a segundo plano,
 * y sin esto el fondo estelar seguiría gastando batería con la pantalla apagada.
 *
 * La firma coincide con `FuenteCiclo` de `ui/animacion/ciclo-app.ts`; se repite aquí para
 * que la infraestructura no dependa de la capa de UI.
 */
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

type FuenteCicloNativa = (avisar: (activa: boolean) => void) => () => void;

export const fuenteCicloCapacitor: FuenteCicloNativa = (avisar) => {
  const pausa = App.addListener("pause", () => avisar(false));
  const vuelta = App.addListener("resume", () => avisar(true));
  return () => void Promise.all([pausa, vuelta]).then((asas) => asas.forEach((a) => a.remove()));
};

/** La fuente nativa solo tiene sentido dentro de la app de Android; en web devuelve `undefined`. */
export function fuenteCicloNativa(): FuenteCicloNativa | undefined {
  return Capacitor.isNativePlatform() ? fuenteCicloCapacitor : undefined;
}
