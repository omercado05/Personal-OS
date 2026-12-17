import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthPuerto } from "../puertos";
import { ErrorAuth, MENSAJES_ERROR_AUTH } from "./errores";
import { ESPERA_REENVIO, FlujoRecuperacion } from "./recuperar-clave";

function authFalso(): AuthPuerto {
  return {
    tokenAcceso: vi.fn(async () => null),
    renovar: vi.fn(async () => false),
    alExpirar: vi.fn(() => () => {}),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
    usuarioActual: vi.fn(async () => null),
    enviarCodigoRecuperacion: vi.fn(async () => {}),
    verificarCodigo: vi.fn(async () => {}),
    cambiarClave: vi.fn(async () => {}),
  };
}

const MENSAJE_CODIGO = "El código no es válido o ya venció. Pide uno nuevo.";

describe("FlujoRecuperacion", () => {
  let auth: AuthPuerto;
  let flujo: FlujoRecuperacion;

  beforeEach(() => {
    vi.useFakeTimers();
    auth = authFalso();
    flujo = new FlujoRecuperacion(auth);
  });

  afterEach(() => {
    flujo.destruir();
    vi.useRealTimers();
  });

  it("avanza correo → código → clave → listo", async () => {
    expect(flujo.paso).toBe("correo");

    await flujo.enviar("  yo@correo.com ");
    expect(auth.enviarCodigoRecuperacion).toHaveBeenCalledWith("yo@correo.com");
    expect(flujo.paso).toBe("codigo");
    expect(flujo.reenviarEn).toBe(ESPERA_REENVIO);

    await flujo.verificar("123 456");
    expect(auth.verificarCodigo).toHaveBeenCalledWith("yo@correo.com", "123456");
    expect(flujo.paso).toBe("clave");

    await flujo.guardar("claveSegura1", "claveSegura1");
    expect(auth.cambiarClave).toHaveBeenCalledWith("claveSegura1");
    expect(flujo.paso).toBe("listo");
    expect(flujo.error).toBeNull();
  });

  it("código incorrecto: muestra el error y sigue en el paso código", async () => {
    await flujo.enviar("yo@correo.com");
    vi.mocked(auth.verificarCodigo).mockRejectedValueOnce(new ErrorAuth("CODIGO_INVALIDO"));

    await flujo.verificar("000000");
    expect(flujo.error).toBe(MENSAJE_CODIGO);
    expect(flujo.paso).toBe("codigo");

    // Cualquier fallo de Supabase que no sea de red cuenta como código inválido.
    vi.mocked(auth.verificarCodigo).mockRejectedValueOnce(new Error("token expired"));
    await flujo.verificar("111111");
    expect(flujo.error).toBe(MENSAJE_CODIGO);
    expect(flujo.paso).toBe("codigo");
  });

  it("sin conexión al verificar lo dice en lugar de culpar al código", async () => {
    await flujo.enviar("yo@correo.com");
    vi.mocked(auth.verificarCodigo).mockRejectedValueOnce(new ErrorAuth("SIN_CONEXION"));
    await flujo.verificar("123456");
    expect(flujo.error).toBe(MENSAJES_ERROR_AUTH.SIN_CONEXION);
    expect(flujo.paso).toBe("codigo");
  });

  it("rechaza códigos que no son 6 dígitos sin llamar a Supabase", async () => {
    await flujo.enviar("yo@correo.com");
    for (const malo of ["", "12345", "1234567", "12a456"]) {
      await flujo.verificar(malo);
      expect(flujo.error).toBe("El código tiene 6 dígitos. Revisa el correo y escríbelo completo.");
      expect(flujo.paso).toBe("codigo");
    }
    expect(auth.verificarCodigo).not.toHaveBeenCalled();
  });

  it("no permite reenviar antes de 60 s", async () => {
    await flujo.enviar("yo@correo.com");
    expect(auth.enviarCodigoRecuperacion).toHaveBeenCalledTimes(1);

    expect(await flujo.reenviar()).toBe(false);
    vi.advanceTimersByTime(59_000);
    expect(flujo.reenviarEn).toBe(1);
    expect(await flujo.reenviar()).toBe(false);
    expect(auth.enviarCodigoRecuperacion).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1_000);
    expect(flujo.reenviarEn).toBe(0);
    expect(await flujo.reenviar()).toBe(true);
    expect(auth.enviarCodigoRecuperacion).toHaveBeenCalledTimes(2);
    expect(auth.enviarCodigoRecuperacion).toHaveBeenLastCalledWith("yo@correo.com");
    expect(flujo.reenviarEn).toBe(ESPERA_REENVIO);
    expect(flujo.aviso).toBe("Te enviamos un código nuevo.");
  });

  it("valida claves distintas y cortas", async () => {
    await flujo.enviar("yo@correo.com");
    await flujo.verificar("123456");

    await flujo.guardar("claveSegura1", "claveSegura2");
    expect(flujo.error).toBe("Las claves no coinciden.");
    expect(flujo.paso).toBe("clave");

    await flujo.guardar("corta", "corta");
    expect(flujo.error).toBe("Usa al menos 8 caracteres.");
    expect(flujo.paso).toBe("clave");

    expect(auth.cambiarClave).not.toHaveBeenCalled();
  });

  it("pide un correo con forma válida antes de llamar a Supabase", async () => {
    await flujo.enviar("  ");
    expect(flujo.error).toBe("Escribe tu correo.");
    await flujo.enviar("sin-arroba");
    expect(flujo.error).toBe("Revisa el correo: parece incompleto.");
    expect(auth.enviarCodigoRecuperacion).not.toHaveBeenCalled();
    expect(flujo.paso).toBe("correo");
  });

  it("si la sesión de recuperación se perdió vuelve al paso código con el reenvío libre", async () => {
    await flujo.enviar("yo@correo.com");
    await flujo.verificar("123456");
    vi.mocked(auth.cambiarClave).mockRejectedValueOnce(new ErrorAuth("SIN_SESION"));

    await flujo.guardar("claveSegura1", "claveSegura1");
    expect(flujo.paso).toBe("codigo");
    expect(flujo.reenviarEn).toBe(0);
    expect(flujo.error).toBe(MENSAJES_ERROR_AUTH.SIN_SESION);
  });

  it("marca ocupado mientras espera a Supabase", async () => {
    let soltar: () => void = () => {};
    vi.mocked(auth.enviarCodigoRecuperacion).mockImplementationOnce(
      () => new Promise<void>((r) => (soltar = r)),
    );
    const envio = flujo.enviar("yo@correo.com");
    expect(flujo.ocupado).toBe(true);
    soltar();
    await envio;
    expect(flujo.ocupado).toBe(false);
  });
});
