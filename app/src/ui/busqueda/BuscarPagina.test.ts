import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import type { BusquedaPuerto, Lista, ParamsBusqueda } from "../../aplicacion/puertos";
import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import type { ResultadoBusqueda } from "../../dominio/modelos";
import BuscarPagina from "./BuscarPagina.vue";

const Vacio = { template: "<div />" };

function resultado(parcial: Partial<ResultadoBusqueda>): ResultadoBusqueda {
  return {
    kind: "task",
    id: "1",
    title: "Comprar café",
    snippet: "",
    tags: [],
    updatedAt: "2026-12-01T10:00:00Z",
    createdAt: "2026-12-01T10:00:00Z",
    ...parcial,
  };
}

function lista(items: ResultadoBusqueda[]): Lista<ResultadoBusqueda> {
  return { items, meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 } };
}

async function montar(
  ruta: string,
  responder: (p: ParamsBusqueda) => Promise<Lista<ResultadoBusqueda>>,
) {
  const buscar = vi.fn(responder);
  const busqueda: BusquedaPuerto = { buscar };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/buscar", component: BuscarPagina },
      { path: "/:resto(.*)*", component: Vacio },
    ],
  });
  await router.push(ruta);
  const envoltura = mount(BuscarPagina, {
    global: {
      plugins: [router],
      provide: { [CLAVE_DEPENDENCIAS as symbol]: { busqueda } as unknown as Dependencias },
    },
    attachTo: document.body,
  });
  actual = envoltura;
  return { envoltura, buscar, router };
}

/** Deja pasar la espera de 300 ms y las promesas de la consulta. */
async function esperarBusqueda(): Promise<void> {
  await new Promise((r) => setTimeout(r, 350));
  await flushPromises();
}

let actual: ReturnType<typeof mount> | null = null;
afterEach(() => {
  actual?.unmount();
  actual = null;
  document.body.innerHTML = "";
});

describe("BuscarPagina", () => {
  it("sin texto explica qué hace y muestra «Todo» más un chip por módulo", async () => {
    const { envoltura, buscar } = await montar("/buscar", async () => lista([]));
    expect(envoltura.text()).toContain("Encuentra lo que guardaste");
    expect(envoltura.text()).toContain("tareas, proyectos y conocimiento");
    expect(envoltura.findAll(".buscar__chip").map((c) => c.text())).toEqual([
      "Todo",
      "Tareas",
      "Proyectos",
      "Conocimiento",
    ]);
    expect(buscar).not.toHaveBeenCalled();
  });

  it("retoma la búsqueda de la URL y cada resultado lleva a su detalle", async () => {
    const { envoltura, buscar } = await montar("/buscar?q=café&tipo=tasks", async () =>
      lista([resultado({ id: "7", status: "PENDING" })]),
    );
    await esperarBusqueda();

    expect(buscar).toHaveBeenCalledWith({ q: "café", type: "tasks", page: 1, pageSize: 20 });
    const enlace = envoltura.find("a.buscar__resultado");
    expect(enlace.attributes("href")).toBe("/tareas/7");
    expect(enlace.text()).toContain("Tareas · Pendiente");
    expect(enlace.text()).toContain("Comprar café");
    expect(envoltura.find('[aria-pressed="true"]').text()).toBe("Tareas");
  });

  it("guarda en la URL lo que se consultó", async () => {
    const { envoltura, router } = await montar("/buscar", async () => lista([resultado({})]));
    await envoltura.find("input").setValue("año");
    await esperarBusqueda();
    expect(router.currentRoute.value.query).toEqual({ q: "año" });
  });

  it("sin resultados en un filtro ofrece buscar en todo", async () => {
    const { envoltura, buscar } = await montar("/buscar?q=zzz&tipo=projects", async () =>
      lista([]),
    );
    await esperarBusqueda();
    expect(envoltura.text()).toContain("Nada con «zzz» en Proyectos");

    const boton = envoltura.findAll("button").find((b) => b.text() === "Buscar en todo");
    await boton!.trigger("click");
    await flushPromises();
    expect(buscar).toHaveBeenLastCalledWith({ q: "zzz", type: "all", page: 1, pageSize: 20 });
  });

  it("si la API falla lo dice y deja reintentar", async () => {
    const { envoltura } = await montar("/buscar?q=café", async () => {
      throw new Error("sin red");
    });
    await esperarBusqueda();
    expect(envoltura.text()).toContain("No pudimos buscar");
    expect(envoltura.findAll("button").some((b) => b.text() === "Reintentar")).toBe(true);
  });
});
