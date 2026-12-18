import { describe, expect, it, vi } from "vitest";

import type { ClienteHttp } from "./cliente-http";
import { crearBusquedaApi } from "./busqueda.api";
import { crearConocimientoApi } from "./conocimiento.api";
import { crearDashboardApi } from "./dashboard.api";
import { crearProyectosApi } from "./proyectos.api";
import { crearTareasApi } from "./tareas.api";

const ZONA = "America/Santiago";
const zonaFija = () => ZONA;

/** Cliente HTTP falso: registra cada llamada y responde lo que se le indique. */
function clienteFalso(respuesta: unknown = null) {
  const fn = vi.fn(async () => respuesta);
  return { http: fn as unknown as ClienteHttp, llamadas: fn.mock.calls as unknown[][] };
}

function ruta(llamadas: unknown[][], i = 0): string {
  return String(llamadas[i]?.[0]);
}

function init(llamadas: unknown[][], i = 0): RequestInit | undefined {
  return llamadas[i]?.[1] as RequestInit | undefined;
}

describe("tareasApi", () => {
  it("listar agrega tz y groupByDay=true", async () => {
    const { http, llamadas } = clienteFalso({ items: [], meta: {} });
    const tareasApi = crearTareasApi(http, zonaFija);

    await tareasApi.listar({ groupByDay: true });

    expect(ruta(llamadas)).toContain("/api/v1/tasks?");
    expect(ruta(llamadas)).toContain("tz=America%2FSantiago");
    expect(ruta(llamadas)).toContain("groupByDay=true");
  });

  it("listar siempre manda tz y omite los booleanos en false", async () => {
    const { http, llamadas } = clienteFalso({ items: [], meta: {} });
    const tareasApi = crearTareasApi(http, zonaFija);

    await tareasApi.listar({ overdue: false, status: "PENDING", page: 2 });

    const url = new URL(ruta(llamadas), "http://x");
    expect(url.pathname).toBe("/api/v1/tasks");
    expect(url.searchParams.get("tz")).toBe(ZONA);
    expect(url.searchParams.get("status")).toBe("PENDING");
    expect(url.searchParams.get("page")).toBe("2");
    // El backend usa z.coerce.boolean(): "false" se leería como true.
    expect(url.searchParams.has("overdue")).toBe(false);
  });

  it("respeta un tz explícito", async () => {
    const { http, llamadas } = clienteFalso({ items: [], meta: {} });
    await crearTareasApi(http, zonaFija).listar({ tz: "Europe/Madrid" });

    expect(new URL(ruta(llamadas), "http://x").searchParams.get("tz")).toBe("Europe/Madrid");
  });

  it("dias pide groupByDay=true con tz", async () => {
    const { http, llamadas } = clienteFalso([{ date: "2026-12-17", count: 2 }]);

    const dias = await crearTareasApi(http, zonaFija).dias({});

    const url = new URL(ruta(llamadas), "http://x");
    expect(url.searchParams.get("groupByDay")).toBe("true");
    expect(url.searchParams.get("tz")).toBe(ZONA);
    expect(dias).toEqual([{ date: "2026-12-17", count: 2 }]);
  });

  it("alternar hace PATCH /toggle, actualizar PUT y borrar DELETE", async () => {
    const { http, llamadas } = clienteFalso({ id: "5" });
    const tareasApi = crearTareasApi(http, zonaFija);

    await tareasApi.alternar("5");
    await tareasApi.actualizar("5", { title: "Nueva" });
    await tareasApi.borrar("5");

    expect(ruta(llamadas, 0)).toBe("/api/v1/tasks/5/toggle");
    expect(init(llamadas, 0)?.method).toBe("PATCH");
    expect(ruta(llamadas, 1)).toBe("/api/v1/tasks/5");
    expect(init(llamadas, 1)).toMatchObject({ method: "PUT", body: '{"title":"Nueva"}' });
    expect(init(llamadas, 2)?.method).toBe("DELETE");
  });
});

describe("conocimientoApi", () => {
  it("crear hace POST /api/v1/knowledge con el body en JSON", async () => {
    const nota = { id: "1", title: "Vim" };
    const { http, llamadas } = clienteFalso(nota);
    const conocimientoApi = crearConocimientoApi(http);
    const entrada = {
      title: "Vim",
      content: "Atajos",
      category: "Linux" as const,
      tags: ["editor"],
    };

    const creada = await conocimientoApi.crear(entrada);

    expect(ruta(llamadas)).toBe("/api/v1/knowledge");
    expect(init(llamadas)?.method).toBe("POST");
    expect(JSON.parse(String(init(llamadas)?.body))).toEqual(entrada);
    expect(creada).toEqual(nota);
  });

  it("listar arma la query sin valores vacíos y etiquetas usa /api/v1/tags", async () => {
    const { http, llamadas } = clienteFalso({ items: [], meta: {} });
    const conocimientoApi = crearConocimientoApi(http);

    await conocimientoApi.listar({ q: "", category: "Linux", tag: "editor" });
    await conocimientoApi.etiquetas();

    expect(ruta(llamadas, 0)).toBe("/api/v1/knowledge?category=Linux&tag=editor");
    expect(ruta(llamadas, 1)).toBe("/api/v1/tags");
  });
});

describe("proyectosApi", () => {
  it("listar filtra por estado y obtener codifica el id", async () => {
    const { http, llamadas } = clienteFalso({ items: [], meta: {} });
    const proyectosApi = crearProyectosApi(http);

    await proyectosApi.listar({ status: "in_progress" });
    await proyectosApi.obtener("12");

    expect(ruta(llamadas, 0)).toBe("/api/v1/projects?status=in_progress");
    expect(ruta(llamadas, 1)).toBe("/api/v1/projects/12");
  });
});

describe("busquedaApi", () => {
  it("buscar manda q, type, page y pageSize", async () => {
    const { http, llamadas } = clienteFalso({ items: [], meta: {} });

    await crearBusquedaApi(http).buscar({ q: "café latte", type: "knowledge", pageSize: 8 });

    const url = new URL(ruta(llamadas), "http://x");
    expect(url.pathname).toBe("/api/v1/search");
    expect(url.searchParams.get("q")).toBe("café latte");
    expect(url.searchParams.get("type")).toBe("knowledge");
    expect(url.searchParams.get("pageSize")).toBe("8");
  });
});

describe("dashboardApi", () => {
  it("metricas siempre manda tz y resumen usa /api/v1/dashboard", async () => {
    const { http, llamadas } = clienteFalso({});
    const dashboardApi = crearDashboardApi(http, zonaFija);

    await dashboardApi.metricas();
    await dashboardApi.resumen();

    expect(ruta(llamadas, 0)).toBe("/api/v1/dashboard/metrics?tz=America%2FSantiago");
    expect(ruta(llamadas, 1)).toBe("/api/v1/dashboard");
  });

  it("sin zona conocida no manda tz", async () => {
    const { http, llamadas } = clienteFalso({});

    await crearDashboardApi(http, () => undefined).metricas();

    expect(ruta(llamadas)).toBe("/api/v1/dashboard/metrics");
  });
});
