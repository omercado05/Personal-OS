import { prisma } from "../lib/prisma.js";

export interface TareaPorAvisar {
  id: bigint;
  userId: bigint;
  title: string;
  dueAt: Date;
}

export interface RecordatorioRepository {
  guardarDispositivo(userId: bigint, token: string): Promise<void>;
  borrarDispositivo(userId: bigint, token: string): Promise<void>;
  /** Olvida un token que Firebase ya no reconoce, sea de quien sea. */
  olvidarToken(token: string): Promise<void>;
  tokensDe(userId: bigint): Promise<string[]>;
  /**
   * Toma las tareas que vencen en la próxima hora y las marca como avisadas en el mismo
   * paso, para que dos ejecuciones a la vez no manden el aviso dos veces.
   */
  reclamar(): Promise<TareaPorAvisar[]>;
  /** Devuelve una tarea a la cola porque el envío falló. */
  liberar(tarea: TareaPorAvisar): Promise<void>;
  /** Secreto con el que pg_cron se identifica (lo genera la migración 0004 en Vault). */
  secretoCron(): Promise<string | null>;
}

// `reclamar` y `liberar` van en SQL a propósito: con el cliente de Prisma cambiarían
// `updated_at`, y avisar no es editar la tarea.
export function createRecordatorioRepository(): RecordatorioRepository {
  return {
    async guardarDispositivo(userId, token) {
      await prisma.pushDevice.upsert({
        where: { token },
        create: { userId, token },
        // Si en el teléfono entra otra cuenta, sus avisos dejan de ser los de la anterior.
        update: { userId },
      });
    },

    async borrarDispositivo(userId, token) {
      await prisma.pushDevice.deleteMany({ where: { userId, token } });
    },

    async olvidarToken(token) {
      await prisma.pushDevice.deleteMany({ where: { token } });
    },

    async tokensDe(userId) {
      const filas = await prisma.pushDevice.findMany({
        where: { userId },
        select: { token: true },
      });
      return filas.map((fila) => fila.token);
    },

    reclamar() {
      return prisma.$queryRaw<TareaPorAvisar[]>`
        UPDATE tasks SET reminded_for = due_at
        WHERE id IN (
          SELECT t.id FROM tasks t
          WHERE t.status = 'PENDING'
            AND t.due_at > (now() AT TIME ZONE 'UTC')
            AND t.due_at <= (now() AT TIME ZONE 'UTC') + interval '1 hour'
            AND t.reminded_for IS DISTINCT FROM t.due_at
            AND EXISTS (SELECT 1 FROM push_devices d WHERE d.user_id = t.user_id)
          ORDER BY t.due_at
          LIMIT 20
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id, user_id AS "userId", title, due_at AS "dueAt"`;
    },

    async liberar(tarea) {
      await prisma.$executeRaw`UPDATE tasks SET reminded_for = NULL WHERE id = ${tarea.id}`;
    },

    async secretoCron() {
      const filas = await prisma.$queryRaw<{ secreto: string }[]>`
        SELECT decrypted_secret AS secreto FROM vault.decrypted_secrets
        WHERE name = 'recordatorios_cron'`;
      return filas[0]?.secreto ?? null;
    },
  };
}
