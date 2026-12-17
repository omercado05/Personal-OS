import { describe, expect, it } from "vitest";
import { createMemoryHistory, type NavigationGuard } from "vue-router";

import { crearRouter } from "../router";
import { moduloDeRuta, MODULOS, validarRegistro } from "./registro";
import type { ModuloApp } from "./tipos";

const Vacio = { template: "<div />" };
const pasa: NavigationGuard = () => true;

function modulo(id: string, paths: string[]): ModuloApp {
  return {
    id,
    nombre: id,
    color: "var(--notas)",
    icono: "",
    rutas: paths.map((path, i) => ({ path, name: `${id}-${i}`, component: Vacio })),
  };
}

/** Nombres de todas las rutas declaradas, incluidas las anidadas. */
function nombres(rutas: readonly { name?: unknown; children?: unknown }[]): string[] {
  return rutas.flatMap((r) => [
    ...(typeof r.name === "string" ? [r.name] : []),
    ...(Array.isArray(r.children) ? nombres(r.children) : []),
  ]);
}

describe("validarRegistro", () => {
  it("lanza con ids repetidos", () => {
    expect(() => validarRegistro([modulo("tareas", ["/tareas"]), modulo("tareas", [])])).toThrow(
      /tareas/,
    );
  });

  it("lanza si una ruta del módulo tareas está fuera de /tareas", () => {
    expect(() => validarRegistro([modulo("tareas", ["/tareas", "/otra"])])).toThrow(/\/otra/);
  });

  it("no confunde /tareasx con una ruta de /tareas", () => {
    expect(() => validarRegistro([modulo("tareas", ["/tareasx"])])).toThrow(/\/tareasx/);
  });

  it("acepta la raíz del módulo y sus subrutas", () => {
    expect(() => validarRegistro([modulo("tareas", ["/tareas", "/tareas/:id"])])).not.toThrow();
  });

  it("MODULOS pasa la validación y va en el orden tareas, proyectos, conocimiento", () => {
    expect(() => validarRegistro(MODULOS)).not.toThrow();
    expect(MODULOS.map((m) => m.id)).toEqual(["tareas", "proyectos", "conocimiento"]);
  });
});

describe("moduloDeRuta", () => {
  it("encuentra el módulo dueño de la ruta y nada para /hoy", () => {
    expect(moduloDeRuta("/proyectos/42", MODULOS)?.id).toBe("proyectos");
    expect(moduloDeRuta("/tareas", MODULOS)?.id).toBe("tareas");
    expect(moduloDeRuta("/hoy", MODULOS)).toBeUndefined();
  });
});

describe("crearRouter", () => {
  it("registra cada ruta declarada por los módulos, más hoy, más y acceso", () => {
    const router = crearRouter(MODULOS, pasa, createMemoryHistory());
    const declaradas = MODULOS.flatMap((m) => nombres(m.rutas));
    expect(declaradas.length).toBeGreaterThanOrEqual(MODULOS.length);
    for (const nombre of [...declaradas, "hoy", "mas", "acceso", "recuperar-clave"]) {
      expect(router.hasRoute(nombre), nombre).toBe(true);
    }
  });

  it("/ y las rutas desconocidas van a /hoy", async () => {
    const router = crearRouter(MODULOS, pasa, createMemoryHistory());
    await router.push("/");
    expect(router.currentRoute.value.path).toBe("/hoy");
    await router.push("/no-existe");
    expect(router.currentRoute.value.path).toBe("/hoy");
  });

  it("aplica la guardia", async () => {
    const router = crearRouter(
      MODULOS,
      (to) => (to.path === "/tareas" ? "/acceso" : true),
      createMemoryHistory(),
    );
    await router.push("/tareas");
    expect(router.currentRoute.value.path).toBe("/acceso");
  });

  it("valida el registro antes de armar el router", () => {
    expect(() => crearRouter([modulo("tareas", ["/otra"])], pasa, createMemoryHistory())).toThrow();
  });
});
