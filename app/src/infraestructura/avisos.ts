/**
 * Avisos de Android con Firebase: pide el permiso, crea el canal «Recordatorios», registra
 * este teléfono en la API y avisa cuando se toca una notificación. Los manda el servidor
 * 1 hora antes de que venza cada tarea, así que llegan con la app cerrada.
 */
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

import type { AvisosPuerto } from "../aplicacion/puertos";
import type { ClienteHttp } from "./api/cliente-http";

const RUTA = "/api/v1/me/dispositivos";
/** El mismo canal que usa el servidor (backend/src/lib/firebase.ts). */
const CANAL = "recordatorios";

/** Solo se abre el detalle de una tarea, nunca otra cosa que venga en el aviso. */
export function rutaDeAviso(datos: unknown): string | null {
  const ruta = (datos as { ruta?: unknown } | null | undefined)?.ruta;
  return typeof ruta === "string" && /^\/tareas\/\d+$/.test(ruta) ? ruta : null;
}

export function crearAvisosCapacitor(
  http: ClienteHttp,
  plugin: typeof PushNotifications = PushNotifications,
): AvisosPuerto {
  let activo = false;
  let token: string | null = null;
  let escuchando: Promise<unknown> | null = null;

  const enviar = (method: "POST" | "DELETE", valor: string) =>
    http(RUTA, { method, body: JSON.stringify({ token: valor }) });

  async function alRecibirToken(valor: string): Promise<void> {
    token = valor;
    if (!activo) return;
    try {
      await enviar("POST", valor);
    } catch {
      // Sin conexión: se vuelve a intentar al cambiar de pantalla.
      activo = false;
    }
  }

  return {
    async activar() {
      if (activo) return;
      activo = true;
      try {
        const { receive } = await plugin.requestPermissions();
        // Si la persona dijo que no, se respeta: no se insiste hasta abrir la app de nuevo.
        if (receive !== "granted") return;
        await plugin.createChannel({
          id: CANAL,
          name: "Recordatorios",
          description: "Aviso 1 hora antes de que venza una tarea",
          importance: 4,
          visibility: 0,
          vibration: true,
        });
        escuchando ??= plugin.addListener("registration", (t) => void alRecibirToken(t.value));
        await escuchando;
        await plugin.register();
      } catch (error) {
        activo = false;
        console.warn("No se pudieron activar los avisos", error);
      }
    },

    async desactivar() {
      activo = false;
      if (token) await enviar("DELETE", token);
    },

    alTocar(abrir) {
      void plugin.addListener("pushNotificationActionPerformed", ({ notification }) => {
        const ruta = rutaDeAviso(notification.data);
        if (ruta) abrir(ruta);
      });
    },
  };
}

/**
 * Sin `google-services.json` en la compilación (no se sube al repositorio) Firebase no
 * arranca y registrarse cerraría la app, así que los avisos quedan apagados.
 */
export function avisosNativos(http: ClienteHttp): AvisosPuerto | undefined {
  const compilado = import.meta.env.VITE_CON_AVISOS === "si";
  return compilado && Capacitor.isNativePlatform() ? crearAvisosCapacitor(http) : undefined;
}
