import { describe, expect, it } from "vitest";

import type { ResultadoBusqueda } from "../../dominio/modelos";
import type { ModuloApp } from "../../modulos/tipos";
import {
  consultaValida,
  filtrosDeBusqueda,
  moduloDeResultado,
  rutaDeResultado,
  textoMeta,
} from "./filtros";

function modulo(parcial: Partial<ModuloApp> & Pick<ModuloApp, "id">): ModuloApp {
  return { nombre: parcial.id, color: "#fff", icono: "", rutas: [], ...parcial };
}

/** Registro falso de 4 módulos; «habitos» no participa en la búsqueda. */
const REGISTRO: readonly ModuloApp[] = [
  modulo({ id: "tareas", color: "var(--tareas)", busqueda: { tipo: "tasks", etiqueta: "Tareas" } }),
  modulo({ id: "habitos" }),
  modulo({
    id: "conocimiento",
    color: "var(--notas)",
    busqueda: { tipo: "knowledge", etiqueta: "Conocimiento" },
  }),
  modulo({
    id: "proyectos",
    color: "var(--proyectos)",
    busqueda: { tipo: "projects", etiqueta: "Proyectos" },
  }),
];

function resultado(parcial: Partial<ResultadoBusqueda>): ResultadoBusqueda {
  return {
    kind: "task",
    id: "1",
    title: "Algo",
    snippet: "",
    tags: [],
    updatedAt: "2026-12-01T10:00:00Z",
    createdAt: "2026-12-01T10:00:00Z",
    ...parcial,
  };
}

describe("filtrosDeBusqueda", () => {
  it("devuelve «Todo» más un filtro por módulo con búsqueda, en el orden del registro", () => {
    const filtros = filtrosDeBusqueda(REGISTRO);
    expect(filtros).toHaveLength(4);
    expect(filtros[0]).toEqual({ tipo: "all", etiqueta: "Todo" });
    expect(filtros.map((f) => f.tipo)).toEqual(["all", "tasks", "knowledge", "projects"]);
    expect(filtros.map((f) => f.etiqueta)).toEqual(["Todo", "Tareas", "Conocimiento", "Proyectos"]);
  });

  it("sin módulos buscables solo queda «Todo»", () => {
    expect(filtrosDeBusqueda([modulo({ id: "habitos" })])).toEqual([
      { tipo: "all", etiqueta: "Todo" },
    ]);
  });
});

describe("consultaValida", () => {
  it("pide al menos 2 caracteres sin contar los espacios de los bordes", () => {
    expect(consultaValida("")).toBe(false);
    expect(consultaValida(" a ")).toBe(false);
    expect(consultaValida("ab")).toBe(true);
    expect(consultaValida("  ñu ")).toBe(true);
  });
});

describe("moduloDeResultado y rutaDeResultado", () => {
  it("relaciona cada tipo de resultado con su módulo y arma la ruta del detalle", () => {
    expect(moduloDeResultado(resultado({ kind: "task" }), REGISTRO)?.id).toBe("tareas");
    expect(moduloDeResultado(resultado({ kind: "project" }), REGISTRO)?.id).toBe("proyectos");
    expect(moduloDeResultado(resultado({ kind: "knowledge" }), REGISTRO)?.id).toBe("conocimiento");
    expect(rutaDeResultado(resultado({ kind: "project", id: "42" }), REGISTRO)).toBe(
      "/proyectos/42",
    );
  });

  it("un resultado sin módulo registrado no tiene ruta", () => {
    const sinProyectos = REGISTRO.filter((m) => m.id !== "proyectos");
    expect(moduloDeResultado(resultado({ kind: "project" }), sinProyectos)).toBeUndefined();
    expect(rutaDeResultado(resultado({ kind: "project" }), sinProyectos)).toBeUndefined();
  });

  it("escapa el id para que no se cuele en otra ruta", () => {
    expect(rutaDeResultado(resultado({ id: "a/b" }), REGISTRO)).toBe("/tareas/a%2Fb");
  });
});

describe("textoMeta", () => {
  it("junta el módulo con el estado o la categoría, con sus etiquetas en español", () => {
    expect(textoMeta(resultado({ kind: "task", status: "PENDING" }), "Tareas")).toBe(
      "Tareas · Pendiente",
    );
    expect(textoMeta(resultado({ kind: "project", status: "in_progress" }), "Proyectos")).toBe(
      "Proyectos · En progreso",
    );
    expect(
      textoMeta(resultado({ kind: "knowledge", category: "Programming" }), "Conocimiento"),
    ).toBe("Conocimiento · Programación");
    expect(textoMeta(resultado({}), "Tareas")).toBe("Tareas");
  });

  it("un valor que la app no conoce se muestra tal cual", () => {
    expect(textoMeta(resultado({ kind: "project", status: "nuevo" }), "Proyectos")).toBe(
      "Proyectos · nuevo",
    );
  });
});
