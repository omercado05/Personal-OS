import { IonApp } from "@ionic/vue";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";
import { h } from "vue";

import { MODULOS } from "../../modulos/registro";
import { crearRouter } from "../../router";
import { CLAVE_AUTH } from "../acceso/claves";
import { CLAVE_DEPENDENCIAS } from "../../dependencias";
import { configurarAnimaciones } from "../animacion/preferencia";
import ShellApp from "./ShellApp.vue";

// Puertos mínimos para las páginas reales que monta el router (p. ej. /tareas).
const depsVacias = {
  tareas: {
    listar: async () => ({ items: [], meta: { page: 1, pageSize: 100, total: 0, totalPages: 1 } }),
    dias: async () => [],
  },
};

function simularAncho(amplio: boolean): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((consulta: string) => ({
      matches: consulta.includes("min-width") ? amplio : false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

async function montarEn(ruta: string) {
  const router = crearRouter(MODULOS, () => true, createMemoryHistory());
  await router.push(ruta);
  const app = mount(
    { render: () => h(IonApp, () => h(ShellApp)) },
    {
      // Las páginas de acceso piden el puerto de auth; para el shell basta con uno vacío.
      global: {
        plugins: [router],
        provide: { [CLAVE_AUTH as symbol]: {}, [CLAVE_DEPENDENCIAS as symbol]: depsVacias },
      },
      attachTo: document.body,
    },
  );
  await flushPromises();
  return app;
}

beforeEach(() => {
  // «Mínimas»: sin fondo animado ni tweens que esperar.
  configurarAnimaciones({ reduceMovimiento: () => true, alCambiarReduccion: () => () => {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("ShellApp", () => {
  it("en móvil muestra la barra inferior con el módulo activo", async () => {
    simularAncho(false);
    const app = await montarEn("/tareas");
    expect(app.find(".barra-inferior").exists()).toBe(true);
    expect(app.find(".columna").exists()).toBe(false);
    expect(app.find('[aria-current="page"]').text()).toBe("Tareas");
    expect(app.find("h1").text()).toBe("Tareas");
  });

  it("desde 992 px muestra la columna lateral con todos los módulos", async () => {
    simularAncho(true);
    const app = await montarEn("/hoy");
    expect(app.find(".barra-inferior").exists()).toBe(false);
    const enlaces = app.findAll(".columna a").map((a) => a.text());
    expect(enlaces).toEqual(["Hoy", "Tareas", "Proyectos", "Conocimiento", "Buscar", "Cuenta"]);
  });

  it("en acceso no hay navegación de la app", async () => {
    simularAncho(false);
    const app = await montarEn("/acceso/recuperar");
    expect(app.find("nav").exists()).toBe(false);
  });
});
