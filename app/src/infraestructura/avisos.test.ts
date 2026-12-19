import type { PushNotifications } from "@capacitor/push-notifications";
import { describe, expect, it, vi } from "vitest";

import { crearAvisosCapacitor, rutaDeAviso } from "./avisos";

function preparar(permiso = "granted") {
  const oyentes: Record<string, (dato: unknown) => void> = {};
  const plugin = {
    requestPermissions: vi.fn(async () => ({ receive: permiso })),
    createChannel: vi.fn(async () => {}),
    addListener: vi.fn(async (evento: string, oyente: (dato: unknown) => void) => {
      oyentes[evento] = oyente;
    }),
    register: vi.fn(async () => oyentes.registration?.({ value: "tel" })),
  };
  const http = vi.fn(async () => null);
  const avisos = crearAvisosCapacitor(http as never, plugin as unknown as typeof PushNotifications);
  return { avisos, plugin, http, oyentes };
}

const peticion = (method: string) => [
  "/api/v1/me/dispositivos",
  { method, body: JSON.stringify({ token: "tel" }) },
];

describe("avisos", () => {
  it("registra el teléfono una sola vez y lo quita al cerrar sesión", async () => {
    const { avisos, http, plugin } = preparar();
    await avisos.activar();
    await avisos.activar();
    expect(plugin.createChannel).toHaveBeenCalledWith(
      expect.objectContaining({ id: "recordatorios" }),
    );
    expect(http.mock.calls).toEqual([peticion("POST")]);
    await avisos.desactivar();
    expect(http).toHaveBeenLastCalledWith(...peticion("DELETE"));
  });

  it("sin permiso no registra nada ni insiste", async () => {
    const { avisos, http, plugin } = preparar("denied");
    await avisos.activar();
    await avisos.activar();
    expect(plugin.requestPermissions).toHaveBeenCalledOnce();
    expect(http).not.toHaveBeenCalled();
  });

  it("si no pudo registrarlo, lo intenta de nuevo", async () => {
    const { avisos, http } = preparar();
    http.mockRejectedValueOnce(new Error("sin red"));
    await avisos.activar();
    await Promise.resolve();
    await avisos.activar();
    expect(http).toHaveBeenCalledTimes(2);
  });

  it("al tocar un aviso abre su tarea", () => {
    const { avisos, oyentes } = preparar();
    const abrir = vi.fn();
    avisos.alTocar(abrir);
    oyentes.pushNotificationActionPerformed?.({ notification: { data: { ruta: "/tareas/7" } } });
    expect(abrir).toHaveBeenCalledWith("/tareas/7");
  });

  it("ignora rutas que no sean de una tarea", () => {
    expect(rutaDeAviso({ ruta: "https://otro.sitio" })).toBeNull();
    expect(rutaDeAviso({ ruta: "/tareas/7/editar" })).toBeNull();
    expect(rutaDeAviso(undefined)).toBeNull();
  });
});
