import { env, type Env } from "../config/env.js";

type SupabaseEnv = Env["supabase"];

/** Parámetros con los que se verifican los *access tokens*. */
export interface AuthConfig {
  jwksUrl: string;
  issuer: string;
  audience: string;
}

/** Audiencia de los tokens de usuario de Supabase Auth. */
const DEFAULT_AUDIENCE = "authenticated";

/**
 * Resuelve la configuración de verificación de JWT de Supabase Auth.
 *
 * Con `SUPABASE_URL` se derivan el JWKS (`/auth/v1/.well-known/jwks.json`), el
 * issuer (`/auth/v1`) y la audiencia (`authenticated`); las variables
 * explícitas tienen prioridad. Sin nada configurado devuelve `null` y las rutas
 * protegidas responden 503 en lugar de aceptar peticiones sin identidad.
 */
export function resolveAuthConfig(supabase: SupabaseEnv = env.supabase): AuthConfig | null {
  const base = supabase.url?.replace(/\/+$/, "");
  const jwksUrl = supabase.jwksUrl ?? (base ? `${base}/auth/v1/.well-known/jwks.json` : undefined);
  const issuer = supabase.issuer ?? (base ? `${base}/auth/v1` : undefined);
  const audience = supabase.audience ?? (base || supabase.issuer ? DEFAULT_AUDIENCE : undefined);

  if (!jwksUrl && !issuer && !supabase.audience) {
    return null;
  }
  if (!jwksUrl || !issuer || !audience) {
    throw new Error(
      "Configuración de autenticación incompleta: define SUPABASE_URL o bien " +
        "SUPABASE_JWKS_URL y SUPABASE_JWT_ISSUER.",
    );
  }
  return { jwksUrl, issuer, audience };
}
