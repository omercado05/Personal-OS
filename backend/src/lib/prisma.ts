/**
 * Cliente de Prisma compartido por los repositorios.
 *
 * Usa el adaptador de node-postgres. En Vercel, `DATABASE_URL` apunta al pooler
 * de Supabase en modo transacción (puerto 6543): cada función serverless abre
 * pocas conexiones y el pooler las reparte, en lugar de agotar las de Postgres.
 */
import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: env.databaseUrl });

export const prisma = new PrismaClient({ adapter });
