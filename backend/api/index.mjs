/**
 * Función serverless de Vercel que sirve toda la API.
 *
 * Vercel ejecuta `pnpm build` (tsc → dist/) y empaqueta este archivo con lo que
 * importa. La instancia de Fastify se crea una vez por instancia de la función
 * y se reutiliza entre peticiones; cada petición HTTP se entrega al servidor
 * interno de Fastify, que aplica CORS, rate limit, autenticación y rutas igual
 * que en local (`src/server.ts`).
 */
import { buildApp } from "../dist/app.js";

const app = buildApp();
const ready = app.ready();

export default async function handler(request, response) {
  await ready;
  app.server.emit("request", request, response);
}
