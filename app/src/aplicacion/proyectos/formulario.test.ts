import { describe, expect, it } from "vitest";

import type { Proyecto } from "../../dominio/modelos";
import {
  aEntradaProyecto,
  desdeProyecto,
  MENSAJE_URL,
  parsearTecnologias,
  validarProyecto,
} from "./formulario";

describe("parsearTecnologias", () => {
  it("pasa a minúsculas y quita vacíos y repetidos", () => {
    expect(parsearTecnologias(" Vue, vue ,TS,, ")).toEqual(["vue", "ts"]);
  });

  it("con texto vacío devuelve una lista vacía", () => {
    expect(parsearTecnologias("   ")).toEqual([]);
  });
});

describe("validarProyecto", () => {
  it("marca el nombre vacío y la URL inválida", () => {
    const errores = validarProyecto({ name: "", url: "nota" });
    expect(Object.keys(errores).sort()).toEqual(["name", "url"]);
    expect(errores.url).toBe(MENSAJE_URL);
    expect(MENSAJE_URL).toBe("Introduce una URL válida (https://…)");
  });

  it("acepta URLs vacías o http(s) y rechaza otros esquemas", () => {
    expect(validarProyecto({ name: "Personal OS", url: "", repositoryUrl: "  " })).toEqual({});
    expect(
      validarProyecto({ name: "Personal OS", url: "https://ejemplo.com", repositoryUrl: "" }),
    ).toEqual({});
    expect(validarProyecto({ name: "X", repositoryUrl: "ftp://repo" })).toEqual({
      repositoryUrl: MENSAJE_URL,
    });
  });

  it("limita el nombre a 255 caracteres, como la API", () => {
    expect(validarProyecto({ name: "a".repeat(256) }).name).toBeDefined();
  });
});

describe("aEntradaProyecto y desdeProyecto", () => {
  it("recorta textos, convierte vacíos en null y parsea las tecnologías", () => {
    expect(
      aEntradaProyecto({
        name: "  Personal OS ",
        description: "  ",
        status: "in_progress",
        url: " https://app.ejemplo.com ",
        repositoryUrl: "",
        technologies: "Vue, Ionic",
      }),
    ).toEqual({
      name: "Personal OS",
      description: null,
      status: "in_progress",
      url: "https://app.ejemplo.com",
      repositoryUrl: null,
      technologies: ["vue", "ionic"],
    });
  });

  it("sin proyecto arranca en «idea» y con proyecto copia sus valores", () => {
    expect(desdeProyecto().status).toBe("idea");
    const proyecto: Proyecto = {
      id: "1",
      name: "Asadero POS",
      description: null,
      status: "completed",
      url: null,
      repositoryUrl: "https://github.com/x/y",
      technologies: ["vue", "ts"],
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-02T00:00:00Z",
    };
    expect(desdeProyecto(proyecto)).toEqual({
      name: "Asadero POS",
      description: "",
      status: "completed",
      url: "",
      repositoryUrl: "https://github.com/x/y",
      technologies: "vue, ts",
    });
  });
});
