/** Piezas comunes de los tests del módulo: datos de ejemplo, puertos falsos y montaje. */
import { flushPromises, mount } from "@vue/test-utils";
import { vi } from "vitest";
import type { Component } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import type { Lista, ProyectosPuerto, TareasPuerto } from "../../aplicacion/puertos";
import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import type { MetaLista, MetricasDashboard, Proyecto, Tarea } from "../../dominio/modelos";
import { configurarAnimaciones } from "../../ui/animacion/preferencia";

export function proyecto(parcial: Partial<Proyecto> & { id: string }): Proyecto {
  return {
    name: `Proyecto ${parcial.id}`,
    description: null,
    status: "in_progress",
    url: null,
    repositoryUrl: null,
    technologies: [],
    createdAt: "2026-11-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    ...parcial,
  };
}

export function tarea(parcial: Partial<Tarea> & { id: string }): Tarea {
  return {
    title: `Tarea ${parcial.id}`,
    description: null,
    status: "PENDING",
    priority: "MEDIUM",
    dueAt: null,
    completedAt: null,
    project: null,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-01T10:00:00Z",
    ...parcial,
  };
}

export function lista<T>(items: T[], meta: Partial<MetaLista> = {}): Lista<T> {
  return {
    items,
    meta: { page: 1, pageSize: 50, total: items.length, totalPages: 1, ...meta },
  };
}

export function proyectosFalso(items: Proyecto[] = []): ProyectosPuerto {
  return {
    listar: vi.fn(async (params) =>
      lista(params.status ? items.filter((p) => p.status === params.status) : items),
    ),
    obtener: vi.fn(async (id: string) => {
      const p = items.find((x) => x.id === id);
      if (!p) throw Object.assign(new Error("No existe"), { status: 404, code: "NOT_FOUND" });
      return p;
    }),
    crear: vi.fn(async (entrada) => proyecto({ id: "99", ...entrada })),
    actualizar: vi.fn(async (id, entrada) => proyecto({ id, ...entrada })),
    borrar: vi.fn(async () => {}),
  };
}

export function tareasFalso(items: Tarea[] = []): TareasPuerto {
  return {
    listar: vi.fn(async () => lista(items)),
    dias: vi.fn(async () => []),
    obtener: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    alternar: vi.fn(),
    borrar: vi.fn(async () => {}),
  } as TareasPuerto;
}

export function metricas(completadas: number, total: number): MetricasDashboard {
  return {
    totals: { knowledge: 0, projects: 0, tags: 0, categories: 0 },
    knowledgeByCategory: [],
    projectsByStatus: [],
    activity: [],
    tasksDueToday: 0,
    tasksOverdue: 0,
    anillos: {
      tareas: { valor: 0, completadas: 0, total: 0 },
      proyectos: { valor: total ? completadas / total : 0, completadas, total },
      conocimiento: { valor: 0, dias: 0 },
    },
  };
}

/** Sin animaciones: los tweens de GSAP no tienen que terminar en los tests. */
export function sinAnimaciones(): void {
  configurarAnimaciones({ reduceMovimiento: () => true, alCambiarReduccion: () => () => {} });
}

export async function montarEnRuta(
  componente: Component,
  ruta: string,
  deps: Partial<Dependencias>,
  props: Record<string, unknown> = {},
): Promise<{ envoltura: ReturnType<typeof mount>; router: Router }> {
  const Vacio = { template: "<div />" };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/proyectos", component: componente },
      { path: "/proyectos/nuevo", component: componente },
      { path: "/proyectos/:id", component: componente },
      { path: "/proyectos/:id/editar", component: componente },
      { path: "/:resto(.*)*", component: Vacio },
    ],
  });
  await router.push(ruta);
  await router.isReady();
  const envoltura = mount(componente, {
    props,
    global: { plugins: [router], provide: { [CLAVE_DEPENDENCIAS as symbol]: deps } },
  });
  await flushPromises();
  return { envoltura, router };
}
