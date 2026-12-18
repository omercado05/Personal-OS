import Fastify, { type FastifyInstance } from "fastify";

import { serializeJson } from "./lib/http.js";
import { buildLoggerOptions } from "./lib/logger.js";
import { registerCors } from "./middleware/cors.js";
import { registerErrorHandlers } from "./middleware/error-handler.js";
import { registerRateLimit, resolveRateLimits, type RateLimits } from "./middleware/rate-limit.js";
import { registerSecurityHeaders } from "./middleware/security-headers.js";
import { createRouteDependencies, registerRoutes, type RouteDependencies } from "./routes/index.js";

export interface BuildAppOptions {
  /**
   * Dependencias de las rutas. Las que no se indican toman su implementación
   * real; en los tests basta con sobreescribir las necesarias.
   */
  dependencies?: Partial<RouteDependencies>;
  /** Presupuestos de rate limiting; solo tienen sentido sobreescribirlos en tests. */
  rateLimits?: Partial<RateLimits>;
}

/**
 * Construye la instancia de Fastify con plugins, serialización y rutas.
 * Se separa de `server.ts` para poder instanciarla en tests sin abrir un puerto.
 */
export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: buildLoggerOptions(),
    // En Vercel la plataforma pone X-Forwarded-For con la IP real del cliente
    // (y descarta la que mande el cliente), así que se confía en ella para que
    // el rate limit cuente por persona y no por el proxy.
    trustProxy: true,
  });

  // Serialización propia: respeta el envelope y convierte BigInt a string.
  app.setReplySerializer((payload) => serializeJson(payload));

  registerSecurityHeaders(app);
  registerCors(app);
  registerErrorHandlers(app);

  // Los límites resueltos se comparten con las rutas que definen presupuestos
  // propios (la búsqueda).
  const rateLimits = resolveRateLimits(options.rateLimits);
  registerRateLimit(app, rateLimits);

  const dependencies: RouteDependencies = {
    ...createRouteDependencies(),
    ...options.dependencies,
  };
  registerRoutes(app, dependencies, rateLimits);

  return app;
}
