/**
 * Utilidades compartidas por los tests del módulo: puertos falsos, tareas de ejemplo y el
 * montaje con router en memoria y dependencias inyectadas.
 */
import { mount } from "@vue/test-utils";
import { vi } from "vitest";
import type { Component } from "vue";
import { createMemoryHistory, createRouter, type RouteRecordRaw } from "vue-router";

import type { Lista, ProyectosPuerto, TareasPuerto } from "../../aplicacion/puertos";
import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import type { Tarea } from "../../dominio/modelos";

export function tareaDePrueba(cambios: Partial<Tarea> = {}): Tarea {
  return {
    id: "7",
    title: "Repasar autómatas",
    description: null,
    status: "PENDING",
    priority: "MEDIUM",
    dueAt: null,
    completedAt: null,
    project: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...cambios,
  };
}

export function lista<T>(items: T[]): Lista<T> {
  return { items, meta: { page: 1, pageSize: 100, total: items.length, totalPages: 1 } };
}

export function tareasFalsas(tareas: Tarea[] = []): TareasPuerto {
  return {
    listar: vi.fn(async () => lista(tareas)),
    dias: vi.fn(async () => []),
    obtener: vi.fn(async (id: string) => tareas.find((t) => t.id === id) ?? tareaDePrueba({ id })),
    crear: vi.fn(async (entrada) => tareaDePrueba({ id: "99", ...entrada } as Partial<Tarea>)),
    actualizar: vi.fn(async (id, entrada) => tareaDePrueba({ id, ...entrada } as Partial<Tarea>)),
    alternar: vi.fn(async (id: string) => {
      const t = tareas.find((x) => x.id === id) ?? tareaDePrueba({ id });
      return { ...t, status: t.status === "PENDING" ? "COMPLETED" : "PENDING" } as Tarea;
    }),
    borrar: vi.fn(async () => {}),
  };
}

export function proyectosFalsos(): ProyectosPuerto {
  return {
    listar: vi.fn(async () =>
      lista([
        {
          id: "3",
          name: "Personal OS",
          description: null,
          status: "in_progress" as const,
          url: null,
          repositoryUrl: null,
          technologies: [],
          createdAt: "2026-12-01T10:00:00.000Z",
          updatedAt: "2026-12-01T10:00:00.000Z",
        },
      ]),
    ),
    obtener: vi.fn(),
    crear: vi.fn(),
    actualizar: vi.fn(),
    borrar: vi.fn(),
  };
}

const Vacio = { template: "<div />" };

/** Monta un componente en `ruta` con un router en memoria y las dependencias dadas. */
export async function montarEn(
  componente: Component,
  ruta: string,
  deps: Partial<Dependencias>,
  rutas: RouteRecordRaw[] = [],
) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...rutas, { path: "/:resto(.*)*", component: Vacio }],
  });
  await router.push(ruta);
  const envoltura = mount(componente, {
    global: { plugins: [router], provide: { [CLAVE_DEPENDENCIAS as symbol]: deps } },
    attachTo: document.body,
  });
  return { router, envoltura };
}
