import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { ErrorAuth } from "../../aplicacion/acceso/errores";
import type { AlmacenClaveValor } from "../almacen-preferencias";

// Cliente de Supabase falso: ningún test sale a la red.
type Oyente = (evento: string, sesion: unknown) => void | Promise<void>;

const estado = vi.hoisted(() => ({
  oyentes: [] as Array<(evento: string, sesion: unknown) => void | Promise<void>>,
  auth: {} as Record<string, Mock>,
  createClient: null as unknown as Mock,
}));

vi.mock("@supabase/supabase-js", () => {
  estado.createClient = vi.fn(() => ({ auth: estado.auth }));
  return { createClient: estado.createClient };
});

import { crearAuthSupabase } from "./auth-supabase";

const almacen: AlmacenClaveValor = {
  getItem: async () => null,
  setItem: async () => {},
  removeItem: async () => {},
};

function sesion(token = "tok-1", email = "yo@correo.com") {
  return { access_token: token, user: { email } };
}

function errorSupabase(props: { name?: string; status?: number; code?: string; message?: string }) {
  return Object.assign(new Error(props.message ?? "error"), {
    name: props.name ?? "AuthApiError",
    status: props.status,
    code: props.code,
  });
}

async function emitir(evento: string, s: unknown = null) {
  for (const oyente of estado.oyentes) await oyente(evento, s);
}

beforeEach(() => {
  estado.oyentes.length = 0;
  estado.auth = {
    getSession: vi.fn(async () => ({ data: { session: sesion() }, error: null })),
    refreshSession: vi.fn(async () => ({ data: { session: sesion("tok-2") }, error: null })),
    signInWithPassword: vi.fn(async () => ({ data: { session: sesion() }, error: null })),
    signOut: vi.fn(async () => {
      await emitir("SIGNED_OUT");
      return { error: null };
    }),
    resetPasswordForEmail: vi.fn(async () => ({ data: {}, error: null })),
    verifyOtp: vi.fn(async () => ({ data: { session: sesion() }, error: null })),
    updateUser: vi.fn(async () => ({ data: { user: {} }, error: null })),
    onAuthStateChange: vi.fn((cb: Oyente) => {
      estado.oyentes.push(cb);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
  };
});

describe("crearAuthSupabase", () => {
  it("crea el cliente con el almacén y la sesión persistente", () => {
    crearAuthSupabase("https://x.supabase.co", "sb_publishable_x", almacen);
    expect(estado.createClient).toHaveBeenCalledWith("https://x.supabase.co", "sb_publishable_x", {
      auth: {
        storage: almacen,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  });

  it("tokenAcceso devuelve session.access_token, o null sin sesión", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    expect(await auth.tokenAcceso()).toBe("tok-1");

    estado.auth.getSession!.mockResolvedValueOnce({ data: { session: null }, error: null });
    expect(await auth.tokenAcceso()).toBeNull();
  });

  it("usuarioActual devuelve el correo de la sesión", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    expect(await auth.usuarioActual()).toEqual({ email: "yo@correo.com" });
    estado.auth.getSession!.mockResolvedValueOnce({ data: { session: null }, error: null });
    expect(await auth.usuarioActual()).toBeNull();
  });

  it("verificarCodigo llama a verifyOtp con type recovery", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    await auth.verificarCodigo("yo@correo.com", "123456");
    expect(estado.auth.verifyOtp).toHaveBeenCalledWith({
      email: "yo@correo.com",
      token: "123456",
      type: "recovery",
    });
  });

  it("enviarCodigoRecuperacion y cambiarClave usan los métodos de Supabase", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    await auth.enviarCodigoRecuperacion("yo@correo.com");
    expect(estado.auth.resetPasswordForEmail).toHaveBeenCalledWith("yo@correo.com");
    await auth.cambiarClave("claveNueva1");
    expect(estado.auth.updateUser).toHaveBeenCalledWith({ password: "claveNueva1" });
  });

  it("traduce los errores de Supabase a ErrorAuth", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);

    estado.auth.signInWithPassword!.mockResolvedValueOnce({
      data: { session: null },
      error: errorSupabase({ status: 400, code: "invalid_credentials" }),
    });
    await expect(auth.iniciarSesion("yo@correo.com", "mala")).rejects.toMatchObject({
      codigo: "CREDENCIALES",
      message: "Correo o clave incorrectos.",
    });

    estado.auth.verifyOtp!.mockResolvedValueOnce({
      data: { session: null },
      error: errorSupabase({ status: 403, code: "otp_expired" }),
    });
    await expect(auth.verificarCodigo("yo@correo.com", "000000")).rejects.toMatchObject({
      codigo: "CODIGO_INVALIDO",
    });

    estado.auth.signInWithPassword!.mockResolvedValueOnce({
      data: { session: null },
      error: errorSupabase({ name: "AuthRetryableFetchError", status: 0 }),
    });
    await expect(auth.iniciarSesion("yo@correo.com", "x")).rejects.toMatchObject({
      codigo: "SIN_CONEXION",
    });

    estado.auth.resetPasswordForEmail!.mockResolvedValueOnce({
      data: null,
      error: errorSupabase({ status: 429, code: "over_email_send_rate_limit" }),
    });
    await expect(auth.enviarCodigoRecuperacion("yo@correo.com")).rejects.toMatchObject({
      codigo: "DEMASIADOS_INTENTOS",
    });

    estado.auth.updateUser!.mockResolvedValueOnce({
      data: { user: null },
      error: errorSupabase({ status: 422, code: "same_password" }),
    });
    await expect(auth.cambiarClave("igual1234")).rejects.toMatchObject({ codigo: "CLAVE_IGUAL" });

    estado.auth.updateUser!.mockResolvedValueOnce({
      data: { user: null },
      error: errorSupabase({ name: "AuthSessionMissingError", status: 400 }),
    });
    await expect(auth.cambiarClave("nueva1234")).rejects.toMatchObject({ codigo: "SIN_SESION" });

    // Un fetch que revienta (sin red) también se traduce.
    estado.auth.signInWithPassword!.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(auth.iniciarSesion("yo@correo.com", "x")).rejects.toBeInstanceOf(ErrorAuth);
  });

  it("renovar devuelve true si Supabase entrega una sesión nueva", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    const expiro = vi.fn();
    auth.alExpirar(expiro);
    expect(await auth.renovar()).toBe(true);
    expect(expiro).not.toHaveBeenCalled();
  });

  it("si el refresco falla: limpia la sesión local, avisa una sola vez y devuelve false", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    const expiro = vi.fn();
    auth.alExpirar(expiro);
    estado.auth.refreshSession!.mockResolvedValue({
      data: { session: null },
      error: errorSupabase({ status: 400, code: "refresh_token_not_found" }),
    });

    // Dos 401 a la vez comparten la misma renovación.
    const [a, b] = await Promise.all([auth.renovar(), auth.renovar()]);
    expect([a, b]).toEqual([false, false]);
    expect(estado.auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(estado.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    // El SIGNED_OUT de esa limpieza no genera un segundo aviso.
    expect(expiro).toHaveBeenCalledTimes(1);
  });

  it("alExpirar se dispara con SIGNED_OUT ajeno y se puede soltar", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    const expiro = vi.fn();
    const soltar = auth.alExpirar(expiro);

    await emitir("SIGNED_OUT");
    expect(expiro).toHaveBeenCalledTimes(1);

    // Tras volver a entrar, una nueva expiración vuelve a avisar.
    await emitir("SIGNED_IN", sesion());
    await emitir("SIGNED_OUT");
    expect(expiro).toHaveBeenCalledTimes(2);

    soltar();
    await emitir("SIGNED_IN", sesion());
    await emitir("SIGNED_OUT");
    expect(expiro).toHaveBeenCalledTimes(2);
  });

  it("cerrarSesion a propósito no avisa de sesión expirada", async () => {
    const auth = crearAuthSupabase("u", "k", almacen);
    const expiro = vi.fn();
    auth.alExpirar(expiro);
    await auth.cerrarSesion();
    expect(estado.auth.signOut).toHaveBeenCalled();
    expect(expiro).not.toHaveBeenCalled();
  });
});
