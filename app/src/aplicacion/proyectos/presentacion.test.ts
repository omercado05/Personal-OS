import { describe, expect, it } from "vitest";

import type { Proyecto } from "../../dominio/modelos";
import {
  esNoEncontrado,
  esSinConexion,
  ordenarTareasDeProyecto,
  progreso,
  proyectoEnCurso,
} from "./presentacion";

function proyecto(id: string, status: Proyecto["status"], updatedAt: string): Proyecto {
  return {
    id,
    name: `P${id}`,
    description: null,
    status,
    url: null,
    repositoryUrl: null,
    technologies: [],
    createdAt: updatedAt,
    updatedAt,
  };
}

describe("proyectoEnCurso", () => {
  it("elige el proyecto en progreso actualizado más recientemente", () => {
    const lista = [
      proyecto("1", "in_progress", "2026-12-01T10:00:00Z"),
      proyecto("2", "completed", "2026-12-16T10:00:00Z"),
      proyecto("3", "in_progress", "2026-12-15T10:00:00Z"),
      proyecto("4", "in_progress", "2026-11-20T10:00:00Z"),
    ];
    expect(proyectoEnCurso(lista)?.id).toBe("3");
  });

  it("sin proyectos en progreso devuelve null", () => {
    expect(proyectoEnCurso([proyecto("2", "completed", "2026-12-16T10:00:00Z")])).toBeNull();
  });
});

describe("progreso", () => {
  it("calcula la fracción y el porcentaje redondeado", () => {
    expect(progreso(2, 3)).toEqual({ fraccion: 2 / 3, porcentaje: 67 });
  });

  it("sin total queda en cero, sin dividir por cero", () => {
    expect(progreso(0, 0)).toEqual({ fraccion: 0, porcentaje: 0 });
  });
});

describe("errores", () => {
  it("reconoce la falta de conexión y el 404 por su código y status", () => {
    expect(esSinConexion({ status: 0, code: "SIN_CONEXION" })).toBe(true);
    expect(esSinConexion(new Error("x"))).toBe(false);
    expect(esNoEncontrado({ status: 404, code: "NOT_FOUND" })).toBe(true);
    expect(esNoEncontrado({ status: 500 })).toBe(false);
  });
});

describe("ordenarTareasDeProyecto", () => {
  it("pone las pendientes por vencimiento (sin fecha al final) y luego las hechas recientes", () => {
    const t = (
      id: string,
      status: "PENDING" | "COMPLETED",
      dueAt: string | null,
      completedAt: string | null = null,
    ) => ({
      id,
      status,
      dueAt,
      completedAt,
    });
    const ordenadas = ordenarTareasDeProyecto([
      t("hecha-vieja", "COMPLETED", null, "2026-12-01T10:00:00Z"),
      t("sin-fecha", "PENDING", null),
      t("tarde", "PENDING", "2026-12-20T10:00:00Z"),
      t("hecha-nueva", "COMPLETED", null, "2026-12-16T10:00:00Z"),
      t("pronto", "PENDING", "2026-12-17T10:00:00Z"),
    ]);
    expect(ordenadas.map((x) => x.id)).toEqual([
      "pronto",
      "tarde",
      "sin-fecha",
      "hecha-nueva",
      "hecha-vieja",
    ]);
  });
});
