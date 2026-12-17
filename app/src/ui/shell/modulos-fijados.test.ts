import { describe, expect, it, vi } from "vitest";

import type { AlmacenClaveValor } from "../../infraestructura/almacen-preferencias";
import { MODULOS } from "../../modulos/registro";
import type { ModuloApp } from "../../modulos/tipos";
import { CLAVE_FIJADOS, crearModulosFijados, resolverFijados } from "./modulos-fijados";

function almacenCon(inicial: Record<string, string> = {}): AlmacenClaveValor & {
  datos: Record<string, string>;
} {
  const datos = { ...inicial };
  return {
    datos,
    getItem: vi.fn(async (k: string) => datos[k] ?? null),
    setItem: vi.fn(async (k: string, v: string) => {
      datos[k] = v;
    }),
    removeItem: vi.fn(async (k: string) => {
      delete datos[k];
    }),
  };
}

const extra: ModuloApp = {
  id: "habitos",
  nombre: "Hábitos",
  color: "#FF7AC6",
  icono: "",
  rutas: [],
};
const CON_EXTRA = [...MODULOS, extra];

describe("resolverFijados", () => {
  it("quita ids desconocidos y repetidos, y corta en 3", () => {
    expect(
      resolverFijados(["x", "tareas", "tareas", "proyectos", "conocimiento", "otro"], MODULOS),
    ).toEqual(["tareas", "proyectos", "conocimiento"]);
  });

  it("con basura devuelve los de por defecto", () => {
    expect(resolverFijados("basura", MODULOS)).toEqual(["tareas", "proyectos", "conocimiento"]);
    expect(resolverFijados(null, MODULOS)).toEqual(["tareas", "proyectos", "conocimiento"]);
    expect(resolverFijados([1, {}, null], MODULOS)).toEqual([
      "tareas",
      "proyectos",
      "conocimiento",
    ]);
  });

  it("completa con los de por defecto sin repetir", () => {
    expect(resolverFijados(["conocimiento"], MODULOS)).toEqual([
      "conocimiento",
      "tareas",
      "proyectos",
    ]);
  });

  it("respeta un módulo nuevo fijado", () => {
    expect(resolverFijados(["habitos", "tareas"], CON_EXTRA)).toEqual([
      "habitos",
      "tareas",
      "proyectos",
    ]);
  });

  it("si un id por defecto ya no existe, completa con otros módulos", () => {
    const sinTareas = CON_EXTRA.filter((m) => m.id !== "tareas");
    expect(resolverFijados([], sinTareas)).toEqual(["proyectos", "conocimiento", "habitos"]);
  });
});

describe("crearModulosFijados", () => {
  it("carga lo guardado y lo sanea", async () => {
    const almacen = almacenCon({ [CLAVE_FIJADOS]: JSON.stringify(["habitos", "habitos", "x"]) });
    const fijados = crearModulosFijados(almacen, CON_EXTRA);
    expect(fijados.ids.value).toEqual(["tareas", "proyectos", "conocimiento"]);
    await fijados.cargar();
    expect(fijados.ids.value).toEqual(["habitos", "tareas", "proyectos"]);
  });

  it("JSON roto en Preferencias: se queda con los de por defecto", async () => {
    const fijados = crearModulosFijados(almacenCon({ [CLAVE_FIJADOS]: "{roto" }), MODULOS);
    await fijados.cargar();
    expect(fijados.ids.value).toEqual(["tareas", "proyectos", "conocimiento"]);
  });

  it("fijar reemplaza al último cuando ya hay 3 y lo guarda", async () => {
    const almacen = almacenCon();
    const fijados = crearModulosFijados(almacen, CON_EXTRA);
    await fijados.cargar();
    await fijados.fijar("habitos");
    expect(fijados.ids.value).toEqual(["tareas", "proyectos", "habitos"]);
    expect(JSON.parse(almacen.datos[CLAVE_FIJADOS] ?? "null")).toEqual([
      "tareas",
      "proyectos",
      "habitos",
    ]);
  });

  it("fijar uno ya fijado o desconocido no cambia nada", async () => {
    const almacen = almacenCon();
    const fijados = crearModulosFijados(almacen, CON_EXTRA);
    await fijados.fijar("proyectos");
    await fijados.fijar("no-existe");
    expect(fijados.ids.value).toEqual(["tareas", "proyectos", "conocimiento"]);
    expect(almacen.setItem).not.toHaveBeenCalled();
  });

  it("una carga lenta no pisa un fijar más reciente", async () => {
    let soltar: (v: string | null) => void = () => {};
    const almacen = almacenCon();
    almacen.getItem = vi.fn(() => new Promise<string | null>((r) => (soltar = r)));
    const fijados = crearModulosFijados(almacen, CON_EXTRA);
    const carga = fijados.cargar();
    await fijados.fijar("habitos");
    soltar(JSON.stringify(["conocimiento"]));
    await carga;
    expect(fijados.ids.value).toEqual(["tareas", "proyectos", "habitos"]);
  });
});
