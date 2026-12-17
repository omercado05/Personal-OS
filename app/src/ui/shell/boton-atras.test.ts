import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { decidirAtras, raicesDeNavegacion, registrarBotonAtras } from "./boton-atras";
import type { EntornoAtras } from "./boton-atras";

const RAICES = ["/hoy", "/mas", "/buscar", "/cuenta", "/tareas", "/proyectos", "/conocimiento"];

function estado(ruta: string, extra: { puedeVolver?: boolean; dialogoAbierto?: boolean } = {}) {
  return {
    ruta,
    puedeVolver: extra.puedeVolver ?? false,
    dialogoAbierto: extra.dialogoAbierto ?? false,
    raices: RAICES,
  };
}

describe("decidirAtras (foco de revisión 5)", () => {
  it("con un diálogo abierto, lo cierra antes que nada", () => {
    expect(decidirAtras(estado("/hoy", { dialogoAbierto: true }))).toBe("cerrar-dialogo");
    expect(decidirAtras(estado("/tareas/5", { dialogoAbierto: true, puedeVolver: true }))).toBe(
      "cerrar-dialogo",
    );
  });

  it("en un detalle con historial, vuelve a la pantalla anterior", () => {
    expect(decidirAtras(estado("/tareas/5", { puedeVolver: true }))).toBe("volver");
  });

  it("en un detalle sin historial (abierto por enlace), sube a «Hoy» en vez de salir", () => {
    expect(decidirAtras(estado("/tareas/5"))).toBe("ir-a-hoy");
  });

  it("en la raíz de un módulo va a «Hoy», aunque haya historial", () => {
    expect(decidirAtras(estado("/tareas"))).toBe("ir-a-hoy");
    expect(decidirAtras(estado("/proyectos", { puedeVolver: true }))).toBe("ir-a-hoy");
    expect(decidirAtras(estado("/cuenta", { puedeVolver: true }))).toBe("ir-a-hoy");
  });

  it("en la raíz de «Hoy» sale de la app", () => {
    expect(decidirAtras(estado("/hoy"))).toBe("salir");
    expect(decidirAtras(estado("/hoy", { puedeVolver: true }))).toBe("salir");
  });

  it("ignora la barra final y la consulta al comparar raíces", () => {
    expect(decidirAtras(estado("/hoy/"))).toBe("salir");
    expect(decidirAtras(estado("/tareas/?filtro=hoy", { puedeVolver: true }))).toBe("ir-a-hoy");
  });
});

describe("raicesDeNavegacion", () => {
  it("suma las raíces fijas y la ruta base de cada módulo", () => {
    expect(raicesDeNavegacion([{ id: "tareas" }, { id: "proyectos" }])).toEqual([
      "/hoy",
      "/mas",
      "/buscar",
      "/cuenta",
      "/tareas",
      "/proyectos",
    ]);
  });
});

/** Entorno falso: guarda el oyente del botón para dispararlo a mano. */
function entornoFalso(dialogo?: { dismiss: () => Promise<unknown> }) {
  let oyente: (() => void) | undefined;
  const quitar = vi.fn();
  const entorno: EntornoAtras = {
    escuchar: (fn) => {
      oyente = fn;
      return quitar;
    },
    dialogoSuperior: vi.fn(async () => dialogo),
    salir: vi.fn(),
  };
  return { entorno, quitar, pulsar: () => oyente?.() };
}

async function routerEn(...rutas: string[]) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/hoy", component: { template: "<div />" } },
      { path: "/tareas", component: { template: "<div />" } },
      { path: "/tareas/:id", component: { template: "<div />" } },
    ],
  });
  for (const ruta of rutas) await router.push(ruta);
  return router;
}

describe("registrarBotonAtras", () => {
  it("con un diálogo abierto lo cierra y no navega", async () => {
    const dismiss = vi.fn(async () => true);
    const router = await routerEn("/hoy", "/tareas", "/tareas/5");
    const { entorno, pulsar } = entornoFalso({ dismiss });
    registrarBotonAtras(router, RAICES, entorno);

    pulsar();
    await vi.waitFor(() => expect(dismiss).toHaveBeenCalled());
    expect(router.currentRoute.value.path).toBe("/tareas/5");
  });

  it("en «Hoy» sale de la app", async () => {
    const router = await routerEn("/hoy");
    const { entorno, pulsar } = entornoFalso();
    registrarBotonAtras(router, RAICES, entorno);

    pulsar();
    await vi.waitFor(() => expect(entorno.salir).toHaveBeenCalled());
  });

  it("en la raíz de un módulo reemplaza la ruta por «Hoy»", async () => {
    const router = await routerEn("/tareas");
    const { entorno, pulsar } = entornoFalso();
    registrarBotonAtras(router, RAICES, entorno);

    pulsar();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/hoy"));
    expect(entorno.salir).not.toHaveBeenCalled();
  });

  it("devuelve la función que deja de escuchar", async () => {
    const router = await routerEn("/hoy");
    const { entorno, quitar } = entornoFalso();
    registrarBotonAtras(router, RAICES, entorno)();
    expect(quitar).toHaveBeenCalled();
  });
});
