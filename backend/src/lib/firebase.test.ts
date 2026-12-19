import { exportPKCS8, generateKeyPair } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { crearMensajeroFirebase, type Aviso } from "./firebase.js";

const aviso: Aviso = {
  titulo: "Pagar",
  texto: "Falta 1 hora",
  ruta: "/tareas/7",
  vigenciaSegundos: 3600,
  etiqueta: "tarea-7",
};
let cuenta: string;

beforeAll(async () => {
  const { privateKey } = await generateKeyPair("RS256", { extractable: true });
  cuenta = JSON.stringify({
    project_id: "proyecto",
    client_email: "cuenta@ejemplo.com",
    private_key: await exportPKCS8(privateKey),
  });
});

function fetchFalso(estado: number, cuerpo: unknown) {
  return vi.fn<typeof fetch>(async (url) =>
    String(url).includes("oauth2")
      ? Response.json({ access_token: "acceso", expires_in: 3600 })
      : Response.json(cuerpo, { status: estado }),
  );
}

describe("crearMensajeroFirebase", () => {
  it("envía el aviso al canal de recordatorios y reutiliza el token de Google", async () => {
    const fetchFn = fetchFalso(200, {});
    const mensajero = crearMensajeroFirebase(cuenta, fetchFn);
    expect(await mensajero.enviar("tel", aviso)).toBe("enviado");
    expect(await mensajero.enviar("tel", aviso)).toBe("enviado");
    expect(fetchFn).toHaveBeenCalledTimes(3);

    const [url, init] = fetchFn.mock.calls[1]!;
    expect(url).toBe("https://fcm.googleapis.com/v1/projects/proyecto/messages:send");
    expect(JSON.parse(String(init?.body)).message).toMatchObject({
      token: "tel",
      notification: { title: "Pagar", body: "Falta 1 hora" },
      data: { ruta: "/tareas/7" },
      android: { priority: "HIGH", ttl: "3600s", notification: { channel_id: "recordatorios" } },
    });
  });

  it("distingue un teléfono dado de baja de un fallo pasajero", async () => {
    const baja = fetchFalso(404, { error: { details: [{ errorCode: "UNREGISTERED" }] } });
    expect(await crearMensajeroFirebase(cuenta, baja).enviar("tel", aviso)).toBe("token-invalido");
    const caida = fetchFalso(503, { error: { details: [{ errorCode: "UNAVAILABLE" }] } });
    expect(await crearMensajeroFirebase(cuenta, caida).enviar("tel", aviso)).toBe("error");
  });

  it("no muestra el contenido de la clave si está mal pegada", () => {
    expect(() => crearMensajeroFirebase("clave-secreta")).toThrow(/^(?!.*clave-secreta).*JSON/);
    expect(() => crearMensajeroFirebase('{"a":"secreto"}')).toThrow(/^(?!.*secreto).*cuenta/);
  });
});
