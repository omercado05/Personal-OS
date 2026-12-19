import { z } from "zod";

/** Cuerpo de `POST` y `DELETE /api/v1/me/dispositivos`. */
export const dispositivoSchema = z.object({
  token: z.string().trim().min(1, "Falta el token del dispositivo").max(4096),
});
