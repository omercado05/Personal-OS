import type { FastifyInstance, FastifyRequest, preHandlerHookHandler } from "fastify";

import { unauthorized } from "../lib/errors.js";
import { success } from "../lib/http.js";
import { extractBearerToken } from "../middleware/auth.js";
import { validateOrThrow } from "../middleware/validate.js";
import { dispositivoSchema } from "../schemas/recordatorio.schema.js";
import type { RecordatorioService } from "../services/recordatorio.service.js";

export interface RecordatorioRoutesOptions {
  auth: preHandlerHookHandler;
  service: RecordatorioService;
}

function requireUserId(request: FastifyRequest): bigint {
  if (!request.user) throw unauthorized("No autenticado");
  return request.user.id;
}

/**
 * - `POST` / `DELETE /me/dispositivos`: el teléfono se apunta o se borra de los avisos.
 * - `POST /internal/recordatorios`: lo llama pg_cron desde Supabase con su propio secreto,
 *   no con la sesión de un usuario.
 */
export function recordatorioRoutes({ auth, service }: RecordatorioRoutesOptions) {
  return async function register(app: FastifyInstance): Promise<void> {
    app.post("/me/dispositivos", { preHandler: auth }, async (request, reply) => {
      const { token } = validateOrThrow(dispositivoSchema, request.body);
      await service.registrar(requireUserId(request), token);
      return reply.status(204).send();
    });

    app.delete("/me/dispositivos", { preHandler: auth }, async (request, reply) => {
      const { token } = validateOrThrow(dispositivoSchema, request.body);
      await service.quitar(requireUserId(request), token);
      return reply.status(204).send();
    });

    app.post("/internal/recordatorios", async (request, reply) => {
      const resumen = await service.avisar(extractBearerToken(request.headers.authorization));
      if (resumen.fallidas > 0) request.log.warn(resumen, "Avisos sin enviar");
      return reply.send(success(resumen));
    });
  };
}
