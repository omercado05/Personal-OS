import { describe, expect, it, vi } from "vitest";

import type { Mensajero, ResultadoEnvio } from "../lib/firebase.js";
import type {
  RecordatorioRepository,
  TareaPorAvisar,
} from "../repositories/recordatorio.repository.js";
import { avisoDeTarea, createRecordatorioService } from "./recordatorio.service.js";

const AHORA = new Date("2026-12-19T15:00:00Z");
const tarea: TareaPorAvisar = {
  id: 7n,
  userId: 1n,
  title: "Pagar el internet",
  dueAt: new Date("2026-12-19T16:00:00Z"),
};

function preparar(resultados: Record<string, ResultadoEnvio | Error>) {
  const repository = {
    guardarDispositivo: vi.fn(async () => {}),
    borrarDispositivo: vi.fn(async () => {}),
    olvidarToken: vi.fn(async () => {}),
    tokensDe: vi.fn(async () => Object.keys(resultados)),
    reclamar: vi.fn(async () => [tarea]),
    liberar: vi.fn(async () => {}),
    secretoCron: vi.fn(async () => "secreto"),
  } satisfies RecordatorioRepository;
  const enviar = vi.fn<Mensajero["enviar"]>(async (token) => {
    const r = resultados[token]!;
    if (r instanceof Error) throw r;
    return r;
  });
  const service = createRecordatorioService({
    repository,
    mensajero: () => ({ enviar }),
    ahora: () => AHORA,
  });
  return { repository, enviar, service };
}

describe("avisoDeTarea", () => {
  it("dice que falta 1 hora y abre la tarea", () => {
    expect(avisoDeTarea(tarea, AHORA)).toEqual({
      titulo: "Pagar el internet",
      texto: "Falta 1 hora para que venza esta tarea.",
      ruta: "/tareas/7",
      vigenciaSegundos: 3600,
      etiqueta: "tarea-7",
    });
  });

  it("dice los minutos si la tarea se creó con menos margen", () => {
    const en = (minutos: number) =>
      avisoDeTarea({ ...tarea, dueAt: new Date(AHORA.getTime() + minutos * 60_000) }, AHORA).texto;
    expect(en(25)).toBe("Faltan 25 minutos para que venza esta tarea.");
    expect(en(1)).toBe("Falta 1 minuto para que venza esta tarea.");
  });
});

describe("avisar", () => {
  it("envía a todos los teléfonos del usuario", async () => {
    const { service, enviar, repository } = preparar({ a: "enviado", b: "enviado" });
    expect(await service.avisar("secreto")).toEqual({ avisadas: 1, fallidas: 0 });
    expect(enviar).toHaveBeenCalledTimes(2);
    expect(repository.liberar).not.toHaveBeenCalled();
  });

  it.each([null, "otro"])("rechaza la credencial %s sin tocar las tareas", async (credencial) => {
    const { service, repository } = preparar({ a: "enviado" });
    await expect(service.avisar(credencial)).rejects.toMatchObject({ statusCode: 401 });
    expect(repository.reclamar).not.toHaveBeenCalled();
  });

  it("rechaza todo si la base no tiene el secreto", async () => {
    const { service, repository } = preparar({ a: "enviado" });
    repository.secretoCron.mockResolvedValue(null as unknown as string);
    await expect(service.avisar("secreto")).rejects.toMatchObject({ statusCode: 401 });
  });

  it("sin Firebase configurado responde 503 y no marca ninguna tarea", async () => {
    const { repository } = preparar({});
    const service = createRecordatorioService({ repository, mensajero: () => null });
    await expect(service.avisar("secreto")).rejects.toMatchObject({ statusCode: 503 });
    expect(repository.reclamar).not.toHaveBeenCalled();
  });

  it("devuelve la tarea a la cola si no llegó a ningún teléfono", async () => {
    const { service, repository } = preparar({ a: "error", b: new Error("sin red") });
    expect(await service.avisar("secreto")).toEqual({ avisadas: 0, fallidas: 1 });
    expect(repository.liberar).toHaveBeenCalledWith(tarea);
  });

  it("no repite el aviso si llegó a uno aunque otro fallara", async () => {
    const { service, repository } = preparar({ a: "enviado", b: "error" });
    expect(await service.avisar("secreto")).toEqual({ avisadas: 1, fallidas: 0 });
    expect(repository.liberar).not.toHaveBeenCalled();
  });

  it("olvida los teléfonos que Firebase ya no reconoce", async () => {
    const { service, repository } = preparar({ viejo: "token-invalido" });
    await service.avisar("secreto");
    expect(repository.olvidarToken).toHaveBeenCalledWith("viejo");
    expect(repository.liberar).not.toHaveBeenCalled();
  });
});
