import { beforeEach, describe, expect, it } from "vitest";

import { almacenPreferencias } from "./almacen-preferencias";

describe("almacenPreferencias", () => {
  beforeEach(() => localStorage.clear());

  it("guarda, lee y borra (en web, sobre localStorage con el prefijo de Capacitor)", async () => {
    expect(await almacenPreferencias.getItem("sesion")).toBeNull();

    await almacenPreferencias.setItem("sesion", "valor");
    expect(await almacenPreferencias.getItem("sesion")).toBe("valor");
    expect(localStorage.getItem("CapacitorStorage.sesion")).toBe("valor");

    await almacenPreferencias.removeItem("sesion");
    expect(await almacenPreferencias.getItem("sesion")).toBeNull();
  });
});
