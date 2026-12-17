import { describe, expect, it } from "vitest";

import { entradaDeFormulario, parsearEtiquetas, validarNota } from "./notas";

describe("parsearEtiquetas", () => {
  it("separa por comas, recorta, pasa a minúsculas y quita vacíos y repetidos", () => {
    expect(parsearEtiquetas(" Docker, docker ,CLI,, linux ")).toEqual(["docker", "cli", "linux"]);
  });

  it("con texto vacío devuelve una lista vacía", () => {
    expect(parsearEtiquetas("   ")).toEqual([]);
  });
});

describe("validarNota", () => {
  it("el título es obligatorio", () => {
    expect(validarNota({ titulo: "   ", etiquetas: "" })).toEqual({
      titulo: "El título es obligatorio.",
    });
  });

  it("limita el título a 255 caracteres", () => {
    expect(validarNota({ titulo: "a".repeat(256), etiquetas: "" }).titulo).toBe(
      "El título no puede pasar de 255 caracteres.",
    );
  });

  it("acepta como mucho 20 etiquetas de hasta 100 caracteres", () => {
    const muchas = Array.from({ length: 21 }, (_, i) => `e${i}`).join(",");
    expect(validarNota({ titulo: "Nota", etiquetas: muchas }).etiquetas).toBe(
      "Puedes poner como mucho 20 etiquetas.",
    );
    expect(validarNota({ titulo: "Nota", etiquetas: "x".repeat(101) }).etiquetas).toBe(
      "Cada etiqueta puede tener como mucho 100 caracteres.",
    );
  });

  it("sin errores devuelve un objeto vacío", () => {
    expect(validarNota({ titulo: "Pooler de Supabase", etiquetas: "db, supabase" })).toEqual({});
  });
});

describe("entradaDeFormulario", () => {
  it("arma el cuerpo de la API con el título recortado y las etiquetas parseadas", () => {
    expect(
      entradaDeFormulario({
        titulo: "  Permisos en Ubuntu ",
        categoria: "Linux",
        contenido: "chmod 750\n",
        etiquetas: "Linux, permisos",
      }),
    ).toEqual({
      title: "Permisos en Ubuntu",
      category: "Linux",
      content: "chmod 750\n",
      tags: ["linux", "permisos"],
    });
  });
});
