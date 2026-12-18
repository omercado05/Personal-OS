import { z } from "zod";

/** Normaliza a `undefined` los claims opcionales emitidos como `null`. */
const optionalClaim = z
  .string()
  .nullish()
  .transform((value) => value ?? undefined);

/**
 * Claims relevantes de un *access token* de Supabase Auth.
 *
 * Verificamos la firma antes de leer los claims; aun así, validamos la forma
 * del payload con Zod. Solo se aceptan tokens de una sesión de usuario
 * (`role: "authenticated"`): los de la clave anónima u otros roles no
 * identifican a nadie y se rechazan.
 */
export const accessTokenClaimsSchema = z
  .object({
    /** Identificador del usuario en Supabase (`users.auth_user_id`). */
    sub: z.string().min(1),
    role: z.literal("authenticated"),
    email: optionalClaim,
    name: optionalClaim,
    user_metadata: z
      .object({ full_name: optionalClaim })
      .nullish()
      .transform((value) => value ?? undefined),
  })
  .transform(({ sub, email, name, user_metadata }) => ({
    sub,
    email,
    name: user_metadata?.full_name ?? name,
  }));

export type AccessTokenClaims = z.infer<typeof accessTokenClaimsSchema>;
