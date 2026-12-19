import { describe, expect, it, vi } from "vitest";

import type { AlmacenClaveValor } from "../../infraestructura/almacen-preferencias";
import { AUSENCIA_BLOQUEO_MS, crearBloqueo } from "./bloqueo";

function preparar(
  o: { disponible?: boolean; acepta?: boolean; guardado?: string; sesion?: boolean } = {},
) {
  const datos = new Map<string, string>(o.guardado ? [["huella", o.guardado]] : []);
  const almacen: AlmacenClaveValor = {
    getItem: async (k) => datos.get(k) ?? null,
    setItem: async (k, v) => void datos.set(k, v),
    removeItem: async (k) => void datos.delete(k),
  };
  const huella = {
    disponible: vi.fn(async () => o.disponible ?? true),
    pedir: vi.fn(async () => o.acepta ?? true),
  };
  const auth = { usuarioActual: async () => (o.sesion === false ? null : { email: "a@b.co" }) };
  return { datos, huella, almacen, auth, bloqueo: crearBloqueo(huella, almacen, auth) };
}

describe("crearBloqueo", () => {
  it("bloquea al abrir si hay sesión y lector, y se abre con la huella", async () => {
    const { bloqueo, datos } = preparar();
    await bloqueo.revisar();
    expect(bloqueo.bloqueada.value).toBe(true);
    expect(await bloqueo.conHuella()).toBe(true);
    expect(bloqueo.bloqueada.value).toBe(false);
    expect(datos.get("huella")).toBe("si");
  });

  it("sigue bloqueada si la huella no coincide o se cancela", async () => {
    const { bloqueo } = preparar({ acepta: false });
    await bloqueo.revisar();
    expect(await bloqueo.conHuella()).toBe(false);
    expect(bloqueo.bloqueada.value).toBe(true);
  });

  it.each([
    ["sin sesión", { sesion: false }],
    ["sin lector y sin haberla usado", { disponible: false }],
    ["si se apagó en Cuenta", { guardado: "no" }],
  ])("no bloquea %s", async (_caso, opciones) => {
    const { bloqueo } = preparar(opciones);
    await bloqueo.revisar();
    expect(bloqueo.bloqueada.value).toBe(false);
  });

  it("no se salta borrando las huellas del teléfono", async () => {
    const { bloqueo } = preparar({ disponible: false, guardado: "si" });
    await bloqueo.revisar();
    expect(bloqueo.bloqueada.value).toBe(true);
  });

  it("en web nunca bloquea", async () => {
    const { almacen, auth } = preparar();
    const bloqueo = crearBloqueo(undefined, almacen, auth);
    await bloqueo.revisar();
    expect(bloqueo.bloqueada.value).toBe(false);
  });

  it("al volver solo bloquea tras una ausencia larga", async () => {
    const { bloqueo } = preparar();
    await bloqueo.alVolver(AUSENCIA_BLOQUEO_MS - 1);
    expect(bloqueo.bloqueada.value).toBe(false);
    await bloqueo.alVolver(AUSENCIA_BLOQUEO_MS);
    expect(bloqueo.bloqueada.value).toBe(true);
  });

  it("apagarla exige la huella", async () => {
    const { bloqueo, datos } = preparar({ acepta: false, guardado: "si" });
    expect(await bloqueo.cambiar(false)).toBe(false);
    expect(datos.get("huella")).toBe("si");
  });
});
