/**
 * Utilidades de los tests del módulo: un `ConocimientoPuerto` falso y el montaje con router
 * en memoria y dependencias inyectadas. No es un test (no termina en `.test.ts`).
 */
import { mount } from "@vue/test-utils";
import { vi } from "vitest";
import type { Component } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import type { ConocimientoPuerto, Lista } from "../../aplicacion/puertos";
import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import type { NotaConocimiento } from "../../dominio/modelos";
import { fichaConocimiento } from "./ficha";

export function nota(parcial: Partial<NotaConocimiento> = {}): NotaConocimiento {
  const ahora = new Date().toISOString();
  return {
    id: "1",
    title: "Pooler de Supabase",
    content: "Usar el puerto 6543 en serverless.",
    category: "Databases",
    tags: ["supabase"],
    createdAt: ahora,
    updatedAt: ahora,
    ...parcial,
  };
}

export function lista(
  items: NotaConocimiento[],
  page = 1,
  totalPages = 1,
): Lista<NotaConocimiento> {
  return { items, meta: { page, pageSize: 20, total: items.length, totalPages } };
}

export function puertoFalso(): ConocimientoPuerto {
  return {
    listar: vi.fn(async () => lista([])),
    obtener: vi.fn(async (id: string) => nota({ id })),
    crear: vi.fn(async (e) => nota({ id: "nueva-1", title: e.title })),
    actualizar: vi.fn(async (id: string, e) => nota({ id, title: e.title })),
    borrar: vi.fn(async () => {}),
    etiquetas: vi.fn(async () => []),
  };
}

/** Error con la forma de `ErrorApi` (status y code), sin importar la infraestructura. */
export function errorApi(status: number, code: string, message = "Fallo"): Error {
  return Object.assign(new Error(message), { status, code });
}

export async function montar(
  componente: Component,
  ruta: string,
  conocimiento: ConocimientoPuerto,
): Promise<{ envoltura: ReturnType<typeof mount>; router: Router }> {
  const router = createRouter({ history: createMemoryHistory(), routes: fichaConocimiento.rutas });
  await router.push(ruta);
  await router.isReady();
  const deps = { conocimiento } as unknown as Dependencias;
  const envoltura = mount(componente, {
    global: { plugins: [router], provide: { [CLAVE_DEPENDENCIAS as symbol]: deps } },
  });
  return { envoltura, router };
}
