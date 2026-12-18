import { describe, expect, it } from "vitest";

import { MENSAJE_SIN_CONEXION, mensajeDeFallo, tipoDeFallo } from "./errores";

/** Imita a `ErrorApi` sin importar la infraestructura: aquí solo importan status y code. */
function errorApi(status: number, code: string, message = "x"): Error {
  return Object.assign(new Error(message), { status, code });
}

describe("tipoDeFallo", () => {
  it("reconoce la falta de conexión por el código del cliente o por el navegador", () => {
    expect(tipoDeFallo(errorApi(0, "SIN_CONEXION"), true)).toBe("sin-conexion");
    expect(tipoDeFallo(new Error("lo que sea"), false)).toBe("sin-conexion");
  });

  it("distingue sesión expirada, no encontrada, datos inválidos y el resto", () => {
    expect(tipoDeFallo(errorApi(401, "SESION_EXPIRADA"), true)).toBe("sesion-expirada");
    expect(tipoDeFallo(errorApi(404, "NOT_FOUND"), true)).toBe("no-encontrada");
    expect(tipoDeFallo(errorApi(400, "VALIDATION_ERROR"), true)).toBe("invalida");
    expect(tipoDeFallo(errorApi(500, "INTERNAL"), true)).toBe("otro");
    expect(tipoDeFallo("cadena suelta", true)).toBe("otro");
  });
});

describe("mensajeDeFallo", () => {
  it("usa el mensaje propio de cada caso y el genérico para el resto", () => {
    expect(mensajeDeFallo(errorApi(0, "SIN_CONEXION"), "No se pudo.", true)).toBe(
      MENSAJE_SIN_CONEXION,
    );
    expect(mensajeDeFallo(errorApi(401, "SESION_EXPIRADA"), "No se pudo.", true)).toBe(
      "Tu sesión expiró. Inicia sesión de nuevo.",
    );
    expect(mensajeDeFallo(errorApi(404, "NOT_FOUND"), "No se pudo.", true)).toBe(
      "Esta nota no existe o ya se borró.",
    );
    expect(mensajeDeFallo(errorApi(500, "INTERNAL"), "No se pudo.", true)).toBe("No se pudo.");
  });

  it("con datos inválidos muestra el mensaje de la API, que ya viene en español", () => {
    expect(
      mensajeDeFallo(errorApi(400, "VALIDATION_ERROR", "Demasiados tags"), "No se pudo.", true),
    ).toBe("Demasiados tags");
  });
});
