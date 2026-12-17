/**
 * Adaptador de `AuthPuerto` sobre Supabase Auth.
 *
 * Supabase se encarga de guardar la sesión (en el almacén inyectado) y de renovarla sola;
 * aquí se traduce su API y sus errores al lenguaje de la app (`ErrorAuth`).
 */
import { createClient } from "@supabase/supabase-js";

import { ErrorAuth, type CodigoErrorAuth } from "../../aplicacion/acceso/errores";
import type { AuthPuerto } from "../../aplicacion/puertos";
import type { AlmacenClaveValor } from "../almacen-preferencias";

/** Lo que nos interesa de un `AuthError` de Supabase (o de cualquier error lanzado). */
interface ErrorSupabase {
  name?: string;
  status?: number;
  code?: string;
}

type Operacion = "login" | "codigo" | "otra";

function traducir(error: unknown, operacion: Operacion): ErrorAuth {
  const e = (error ?? {}) as ErrorSupabase;
  const codigo = ((): CodigoErrorAuth => {
    // Sin red, Supabase responde AuthRetryableFetchError (status 0) o el fetch revienta.
    if (e.name === "AuthRetryableFetchError" || e.status === 0 || error instanceof TypeError) {
      return "SIN_CONEXION";
    }
    if (e.status === 429 || e.code?.startsWith("over_")) return "DEMASIADOS_INTENTOS";
    if (e.name === "AuthSessionMissingError" || e.code === "session_not_found") {
      return "SIN_SESION";
    }
    if (e.code === "same_password") return "CLAVE_IGUAL";
    if (e.code === "weak_password") return "CLAVE_DEBIL";
    // Supabase no distingue «no existe» de «clave mala» a propósito, y nosotros tampoco.
    if (operacion === "login") return "CREDENCIALES";
    if (operacion === "codigo") return "CODIGO_INVALIDO";
    return "DESCONOCIDO";
  })();
  return new ErrorAuth(codigo);
}

/** Ejecuta una llamada de Supabase y lanza `ErrorAuth` si devolvió o lanzó un error. */
async function ejecutar<T extends { error: unknown }>(
  operacion: Operacion,
  llamada: () => Promise<T>,
): Promise<T> {
  let resultado: T;
  try {
    resultado = await llamada();
  } catch (error) {
    throw traducir(error, operacion);
  }
  if (resultado.error) throw traducir(resultado.error, operacion);
  return resultado;
}

export function crearAuthSupabase(
  url: string,
  clavePublicable: string,
  almacen: AlmacenClaveValor,
): AuthPuerto {
  const { auth } = createClient(url, clavePublicable, {
    auth: {
      storage: almacen,
      persistSession: true,
      autoRefreshToken: true,
      // El acceso es por código, no por enlace: no hay sesión que leer de la URL.
      detectSessionInUrl: false,
    },
  });

  const oyentes = new Set<() => void>();
  // Un solo aviso por expiración, aunque lleguen el fallo del refresco y su SIGNED_OUT.
  let avisado = false;
  // Mientras somos nosotros quienes cierran la sesión, su SIGNED_OUT no es una expiración.
  let saliendoAdrede = false;
  let renovando: Promise<boolean> | null = null;

  function avisarExpiracion(): void {
    if (avisado) return;
    avisado = true;
    for (const oyente of [...oyentes]) oyente();
  }

  auth.onAuthStateChange((evento) => {
    if (evento === "SIGNED_IN" || evento === "TOKEN_REFRESHED") {
      avisado = false;
    } else if (evento === "SIGNED_OUT" && !saliendoAdrede) {
      // Supabase emite SIGNED_OUT cuando su auto-refresco ya no puede renovar el token.
      avisarExpiracion();
    }
  });

  async function cerrarLocal(): Promise<void> {
    saliendoAdrede = true;
    try {
      await auth.signOut({ scope: "local" });
    } catch {
      // Si ni siquiera se puede limpiar, el aviso igual manda al login.
    } finally {
      saliendoAdrede = false;
    }
  }

  async function intentarRenovar(): Promise<boolean> {
    try {
      const { data, error } = await auth.refreshSession();
      if (!error && data.session) return true;
    } catch {
      // Cae al caso de abajo: no se pudo renovar.
    }
    // Se borra la sesión guardada para que la guardia no crea que seguimos dentro y
    // devuelva al usuario a una pantalla que ya no puede cargar datos.
    await cerrarLocal();
    avisarExpiracion();
    return false;
  }

  return {
    async tokenAcceso() {
      const { data } = await auth.getSession();
      return data.session?.access_token ?? null;
    },

    renovar() {
      // Varias peticiones con 401 a la vez comparten una sola renovación.
      renovando ??= intentarRenovar().finally(() => {
        renovando = null;
      });
      return renovando;
    },

    alExpirar(cb) {
      oyentes.add(cb);
      return () => {
        oyentes.delete(cb);
      };
    },

    async iniciarSesion(email, clave) {
      await ejecutar("login", () => auth.signInWithPassword({ email, password: clave }));
      avisado = false;
    },

    async cerrarSesion() {
      saliendoAdrede = true;
      try {
        await auth.signOut();
      } finally {
        saliendoAdrede = false;
      }
    },

    async usuarioActual() {
      // getSession lee el almacén local: no sale a la red en cada navegación.
      const { data } = await auth.getSession();
      const email = data.session?.user.email;
      return email ? { email } : null;
    },

    async enviarCodigoRecuperacion(email) {
      await ejecutar("otra", () => auth.resetPasswordForEmail(email));
    },

    async verificarCodigo(email, codigo) {
      await ejecutar("codigo", () => auth.verifyOtp({ email, token: codigo, type: "recovery" }));
    },

    async cambiarClave(nueva) {
      await ejecutar("otra", () => auth.updateUser({ password: nueva }));
    },
  };
}
