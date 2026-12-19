import { createHash, timingSafeEqual } from "node:crypto";

import { env } from "../config/env.js";
import { AppError, unauthorized } from "../lib/errors.js";
import { crearMensajeroFirebase, type Aviso, type Mensajero } from "../lib/firebase.js";
import {
  createRecordatorioRepository,
  type RecordatorioRepository,
  type TareaPorAvisar,
} from "../repositories/recordatorio.repository.js";

export interface ResumenEnvio {
  avisadas: number;
  fallidas: number;
}

export interface RecordatorioService {
  registrar(userId: bigint, token: string): Promise<void>;
  quitar(userId: bigint, token: string): Promise<void>;
  /** Avisa de las tareas por vencer. `credencial` es el secreto que manda pg_cron. */
  avisar(credencial: string | null): Promise<ResumenEnvio>;
}

/** Compara en tiempo constante; el hash iguala los largos. */
function iguales(a: string, b: string): boolean {
  const hash = (valor: string) => createHash("sha256").update(valor).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** «Falta 1 hora» en el caso normal; los minutos si la tarea se creó con menos margen. */
export function avisoDeTarea(tarea: TareaPorAvisar, ahora: Date): Aviso {
  const segundos = Math.max(60, Math.round((tarea.dueAt.getTime() - ahora.getTime()) / 1000));
  const minutos = Math.round(segundos / 60);
  const falta =
    minutos >= 55 ? "Falta 1 hora" : minutos === 1 ? "Falta 1 minuto" : `Faltan ${minutos} minutos`;
  return {
    titulo: tarea.title,
    texto: `${falta} para que venza esta tarea.`,
    ruta: `/tareas/${tarea.id}`,
    vigenciaSegundos: segundos,
    etiqueta: `tarea-${tarea.id}`,
  };
}

export interface RecordatorioServiceOptions {
  repository?: RecordatorioRepository;
  /** `null` si Firebase no está configurado. */
  mensajero?: () => Mensajero | null;
  ahora?: () => Date;
}

export function createRecordatorioService(
  options: RecordatorioServiceOptions = {},
): RecordatorioService {
  const repository = options.repository ?? createRecordatorioRepository();
  const ahora = options.ahora ?? (() => new Date());
  // Se crea en el primer envío: una clave mal pegada no debe tumbar el resto de la API.
  let propio: Mensajero | null = null;
  const mensajero =
    options.mensajero ??
    (() => {
      if (!env.firebaseServiceAccount) return null;
      propio ??= crearMensajeroFirebase(env.firebaseServiceAccount);
      return propio;
    });

  /** Verdadero si el aviso llegó al menos a un teléfono o ya no hay a quién mandarlo. */
  async function avisarTarea(tarea: TareaPorAvisar, canal: Mensajero): Promise<boolean> {
    const tokens = await repository.tokensDe(tarea.userId);
    const aviso = avisoDeTarea(tarea, ahora());
    const resultados = await Promise.all(
      tokens.map(async (token) => {
        const resultado = await canal.enviar(token, aviso).catch(() => "error" as const);
        if (resultado === "token-invalido") await repository.olvidarToken(token);
        return resultado;
      }),
    );
    return resultados.includes("enviado") || !resultados.includes("error");
  }

  return {
    registrar: (userId, token) => repository.guardarDispositivo(userId, token),
    quitar: (userId, token) => repository.borrarDispositivo(userId, token),

    async avisar(credencial) {
      const secreto = credencial ? await repository.secretoCron() : null;
      if (!credencial || !secreto || !iguales(credencial, secreto)) {
        throw unauthorized("Credencial inválida");
      }
      const canal = mensajero();
      if (!canal) {
        throw new AppError(503, "PUSH_NOT_CONFIGURED", "Los avisos no están configurados");
      }

      const tareas = await repository.reclamar();
      const exitos = await Promise.all(
        tareas.map(async (tarea) => {
          const ok = await avisarTarea(tarea, canal).catch(() => false);
          if (!ok) await repository.liberar(tarea);
          return ok;
        }),
      );
      const avisadas = exitos.filter(Boolean).length;
      return { avisadas, fallidas: exitos.length - avisadas };
    },
  };
}
