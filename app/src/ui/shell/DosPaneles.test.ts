import { IonApp } from "@ionic/vue";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { createMemoryHistory, type Router } from "vue-router";

import { CLAVE_DEPENDENCIAS } from "../../dependencias";
import { tareaDePrueba, tareasFalsas } from "../../modulos/tareas/prueba-utiles";
import { MODULOS } from "../../modulos/registro";
import type { ModuloApp } from "../../modulos/tipos";
import { crearRouter, crearRutas } from "../../router";
import { CLAVE_AUTH } from "../acceso/claves";
import { configurarAnimaciones } from "../animacion/preferencia";
import { enDosPaneles } from "./dos-paneles";
import ShellApp from "./ShellApp.vue";

const TAREAS = [
  tareaDePrueba({ id: "7", title: "Repasar autómatas" }),
  tareaDePrueba({ id: "8", title: "Leer el paper" }),
];

/** Simula `matchMedia` para un ancho de ventana dado (solo importa la consulta `min-width`). */
function simularAnchoPx(px: number): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((consulta: string) => {
      const minimo = Number(/min-width:\s*(\d+)px/.exec(consulta)?.[1] ?? Infinity);
      return { matches: px >= minimo, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    }),
  );
}

async function montarShell(ruta: string) {
  const tareas = tareasFalsas(TAREAS);
  const router: Router = crearRouter(MODULOS, () => true, createMemoryHistory());
  await router.push(ruta);
  const app = mount(
    { render: () => h(IonApp, () => h(ShellApp)) },
    {
      global: {
        plugins: [router],
        provide: { [CLAVE_AUTH as symbol]: {}, [CLAVE_DEPENDENCIAS as symbol]: { tareas } },
      },
      attachTo: document.body,
    },
  );
  await flushPromises();
  return { app, router, tareas };
}

beforeEach(() => {
  configurarAnimaciones({ reduceMovimiento: () => true, alCambiarReduccion: () => () => {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("enDosPaneles", () => {
  const ficha = MODULOS.find((m) => m.id === "tareas") as ModuloApp;

  it("anida las rutas bajo /<id> sin cambiar sus name ni sus paths", () => {
    const [padre] = enDosPaneles(ficha);
    expect(padre?.path).toBe("/tareas");
    expect(padre?.name).toBeUndefined();

    const router = crearRouter(MODULOS, () => true, createMemoryHistory());
    expect(router.resolve({ name: "tareas" }).path).toBe("/tareas");
    expect(router.resolve({ name: "tareas-nueva" }).path).toBe("/tareas/nueva");
    expect(router.resolve({ name: "tarea", params: { id: "7" } }).path).toBe("/tareas/7");
    expect(router.resolve({ name: "tarea-editar", params: { id: "7" } }).path).toBe(
      "/tareas/7/editar",
    );
    expect(router.resolve("/tareas/nueva").name).toBe("tareas-nueva");
  });

  it("los módulos sin `dosPaneles` quedan como los declararon", () => {
    const plano: ModuloApp = { ...ficha, id: "plano", dosPaneles: false, rutas: [] };
    const rutas = crearRutas([
      { ...plano, rutas: [{ path: "/plano", name: "plano", component: {} }] },
    ]);
    expect(rutas.find((r) => r.path === "/plano")?.name).toBe("plano");
  });

  it("todos los módulos del registro usan dos paneles", () => {
    expect(MODULOS.every((m) => m.dosPaneles)).toBe(true);
  });
});

describe("DosPaneles en el shell", () => {
  it("a 1280 px la lista y el detalle coexisten", async () => {
    simularAnchoPx(1280);
    const { app } = await montarShell("/tareas/7");

    const lista = app.find(".dos-paneles__lista");
    const detalle = app.find(".dos-paneles__detalle");
    expect(lista.exists()).toBe(true);
    expect(lista.find("h1").text()).toBe("Tareas");
    expect(lista.text()).toContain("Leer el paper");
    expect(detalle.find("h1").text()).toBe("Repasar autómatas");
  });

  it("a 1280 px en la lista el panel derecho invita a elegir un elemento", async () => {
    simularAnchoPx(1280);
    const { app } = await montarShell("/tareas");

    expect(app.find(".dos-paneles__lista h1").text()).toBe("Tareas");
    expect(app.find(".dos-paneles__vacio").text()).toContain("Elige un elemento");
  });

  it("a 375 px solo se ve la pantalla de la ruta, como siempre", async () => {
    simularAnchoPx(375);
    const { app } = await montarShell("/tareas/7");

    expect(app.find(".dos-paneles__lista").exists()).toBe(false);
    expect(app.findAll("h1").map((h1) => h1.text())).toEqual(["Repasar autómatas"]);
  });

  it("la lista marca con aria-current el elemento abierto", async () => {
    simularAnchoPx(1280);
    const { app, router } = await montarShell("/tareas/7");

    const actual = () => app.findAll('.dos-paneles__lista [aria-current="page"]');
    expect(actual().map((a) => a.text())).toEqual([expect.stringContaining("Repasar autómatas")]);

    await router.push("/tareas/8");
    await flushPromises();
    expect(actual().map((a) => a.text())).toEqual([expect.stringContaining("Leer el paper")]);
  });

  it("cambiar de detalle no recarga la lista ni la vuelve a montar", async () => {
    simularAnchoPx(1280);
    const { app, router, tareas } = await montarShell("/tareas/7");
    const lista = app.find(".dos-paneles__lista .ion-page").element;
    const llamadas = vi.mocked(tareas.listar).mock.calls.length;

    await router.push("/tareas/8");
    await flushPromises();

    expect(app.find(".dos-paneles__detalle h1").text()).toBe("Leer el paper");
    expect(vi.mocked(tareas.listar).mock.calls.length).toBe(llamadas);
    expect(app.find(".dos-paneles__lista .ion-page").element).toBe(lista);
  });

  it("al borrar en el panel derecho la lista se refresca", async () => {
    simularAnchoPx(1280);
    const { app, tareas } = await montarShell("/tareas/7");
    const llamadas = vi.mocked(tareas.listar).mock.calls.length;

    // El `ion-alert` no se abre en jsdom: se dispara su botón «Borrar» a través del handler.
    // La lista también tiene uno, pero sin tarea elegida su «Borrar» no hace nada.
    for (const alerta of app.findAllComponents({ name: "IonAlert" })) {
      const botones = alerta.props("buttons") as { role?: string; handler?: () => void }[];
      botones.find((b) => b.role === "destructive")?.handler?.();
    }
    await flushPromises();

    expect(tareas.borrar).toHaveBeenCalledWith("7");
    expect(vi.mocked(tareas.listar).mock.calls.length).toBeGreaterThan(llamadas);
    expect(app.find(".dos-paneles__vacio").exists()).toBe(true);
  });
});
