// Componentes falsos (tarjetas y «Tu actividad») definidos aquí mismo para el test.
/* eslint-disable vue/one-component-per-file */
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import type { MetricasDashboard } from "../../dominio/modelos";
import { configurarAnimaciones } from "../animacion/preferencia";
import HoyPagina from "./HoyPagina.vue";

// `vi.hoisted`: el mock del registro se eleva al inicio del archivo y necesita las tarjetas.
const { TarjetaTareas, TarjetaProyectos } = await vi.hoisted(async () => {
  const { defineComponent, h } = await import("vue");
  /** Tarjeta falsa de Tareas: un botón que avisa `cambio`, como la real al completar una. */
  const TarjetaTareas = defineComponent({
    emits: ["cambio"],
    setup(_, { emit }) {
      return () =>
        h(
          "button",
          { class: "tarjeta-tareas", onClick: () => emit("cambio", { id: "t1" }) },
          "Hecha",
        );
    },
  });
  /** Tarjeta falsa de Proyectos: muestra cuántas tareas totales le llegaron por prop. */
  const TarjetaProyectos = defineComponent({
    props: { metricas: { type: Object, default: null } },
    setup(props) {
      return () =>
        h(
          "p",
          { class: "tarjeta-proyectos" },
          props.metricas
            ? `total ${(props.metricas as { anillos: { proyectos: { total: number } } }).anillos.proyectos.total}`
            : "sin métricas",
        );
    },
  });
  return { TarjetaTareas, TarjetaProyectos };
});

vi.mock("../../modulos/registro", () => ({
  MODULOS: [
    {
      id: "tareas",
      nombre: "Tareas",
      color: "var(--tareas)",
      icono: "",
      rutas: [],
      anillo: ({ metricas }: { metricas: MetricasDashboard }) => ({
        valor: metricas.anillos.tareas.valor,
        etiqueta: `${metricas.anillos.tareas.completadas} de ${metricas.anillos.tareas.total} hoy`,
      }),
      tarjetaHoy: TarjetaTareas,
    },
    {
      id: "proyectos",
      nombre: "Proyectos",
      color: "var(--proyectos)",
      icono: "",
      rutas: [],
      anillo: async ({ metricas }: { metricas: MetricasDashboard }) => ({
        valor: metricas.anillos.proyectos.valor,
        etiqueta: "proyectos",
      }),
      tarjetaHoy: TarjetaProyectos,
    },
    { id: "sin-anillo", nombre: "Otro", color: "var(--notas)", icono: "", rutas: [] },
    {
      id: "conocimiento",
      nombre: "Conocimiento",
      color: "var(--notas)",
      icono: "",
      rutas: [],
      anillo: ({ metricas }: { metricas: MetricasDashboard }) => ({
        valor: metricas.anillos.conocimiento.valor,
        etiqueta: "notas",
      }),
    },
  ],
}));

// Chart.js no corre en jsdom (no hay canvas): «Tu actividad» se cambia por un marcador.
vi.mock("./TuActividad.vue", () => ({
  __esModule: true,
  default: defineComponent({
    props: { metricas: { type: Object, required: true } },
    setup: () => () => h("div", { class: "actividad-falsa" }),
  }),
}));

function metricas(tareas: number, totalProyectos = 4): MetricasDashboard {
  return {
    totals: { knowledge: 0, projects: 0, tags: 0, categories: 0 },
    knowledgeByCategory: [],
    projectsByStatus: [],
    activity: [],
    tasksDueToday: 0,
    tasksOverdue: 0,
    anillos: {
      tareas: { valor: tareas, completadas: 1, total: 4 },
      proyectos: { valor: 0.5, completadas: 2, total: totalProyectos },
      conocimiento: { valor: 1, dias: 7 },
    },
  };
}

let actual: VueWrapper | null = null;

async function montar(metricasFn: () => Promise<MetricasDashboard>) {
  const Vacio = { render: () => h("div") };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/hoy", name: "hoy", component: HoyPagina },
      { path: "/buscar", name: "buscar", component: Vacio },
      { path: "/cuenta", name: "cuenta", component: Vacio },
    ],
  });
  await router.push("/hoy");
  const dashboard = { resumen: vi.fn(), metricas: vi.fn(metricasFn) };
  const envoltura = mount(HoyPagina, {
    global: {
      plugins: [router],
      provide: { [CLAVE_DEPENDENCIAS as symbol]: { dashboard } as unknown as Dependencias },
    },
    attachTo: document.body,
  });
  actual = envoltura;
  await flushPromises();
  return { envoltura, dashboard };
}

function centro(envoltura: VueWrapper): string {
  return envoltura.get(".centro .contador").text();
}

beforeEach(() => {
  // «Mínimas»: anillos y contador sin animar, así el valor final se lee de inmediato.
  configurarAnimaciones({ reduceMovimiento: () => true });
});

afterEach(() => {
  actual?.unmount();
  actual = null;
});

describe("HoyPagina", () => {
  it("muestra la fecha local, el título y los accesos a Buscar y Cuenta", async () => {
    const { envoltura } = await montar(async () => metricas(0.25));

    expect(envoltura.get("h1").text()).toBe("Hoy");
    expect(envoltura.get(".hoy__fecha").text()).toMatch(/^[A-ZÁÉÍÓÚ][a-záé]+ \d{1,2} de [a-z]+$/);
    const enlaces = envoltura.findAll("a.hoy__acceso").map((a) => a.attributes("href"));
    expect(enlaces).toEqual(["/buscar", "/cuenta"]);
  });

  it("dibuja un anillo por módulo con `anillo`, en orden, y el promedio en el centro", async () => {
    const { envoltura } = await montar(async () => metricas(0.25));

    const anillos = envoltura.findAll("circle.anillo").map((c) => c.attributes("data-id"));
    expect(anillos).toEqual(["tareas", "proyectos", "conocimiento"]);
    // (0.25 + 0.5 + 1) / 3 = 58 %
    expect(centro(envoltura)).toBe("58%");
    expect(envoltura.text()).toContain("de tu día");
    expect(envoltura.get(".hoy__leyenda").text()).toContain("1 de 4 hoy");
  });

  it("apila las tarjetas en el orden del registro y pasa las métricas solo a Proyectos", async () => {
    const { envoltura, dashboard } = await montar(async () => metricas(0.25));

    const tarjetas = envoltura.findAll(".hoy__tarjeta");
    expect(tarjetas).toHaveLength(2);
    expect(tarjetas[0]?.find(".tarjeta-tareas").exists()).toBe(true);
    expect(envoltura.get(".tarjeta-proyectos").text()).toBe("total 4");
    expect(envoltura.get(".tarjeta-tareas").attributes("metricas")).toBeUndefined();
    expect(dashboard.metricas).toHaveBeenCalledTimes(1);
    expect(envoltura.find(".actividad-falsa").exists()).toBe(true);
  });

  it("al completar una tarea en su tarjeta vuelve a pedir las métricas y el anillo avanza", async () => {
    let valor = 0.25;
    const { envoltura, dashboard } = await montar(async () => metricas(valor, 5));
    expect(centro(envoltura)).toBe("58%");

    valor = 1;
    await envoltura.get(".tarjeta-tareas").trigger("click");
    await flushPromises();

    expect(dashboard.metricas).toHaveBeenCalledTimes(2);
    // (1 + 0.5 + 1) / 3 = 83 %
    expect(centro(envoltura)).toBe("83%");
    expect(envoltura.get(".tarjeta-proyectos").text()).toBe("total 5");
  });

  it("si fallan las métricas avisa y deja reintentar", async () => {
    let falla = true;
    const { envoltura, dashboard } = await montar(async () => {
      if (falla) throw Object.assign(new Error("sin red"), { code: "SIN_CONEXION", status: 0 });
      return metricas(0.25);
    });

    const alerta = envoltura.get('[role="alert"]');
    expect(alerta.text()).toContain("Sin conexión");
    expect(centro(envoltura)).toBe("0%");
    // Sin métricas, la tarjeta de Proyectos se monta igual y las pide ella.
    expect(envoltura.get(".tarjeta-proyectos").text()).toBe("sin métricas");

    falla = false;
    await envoltura.get(".hoy__boton").trigger("click");
    await flushPromises();

    expect(dashboard.metricas).toHaveBeenCalledTimes(2);
    expect(envoltura.find('[role="alert"]').exists()).toBe(false);
    expect(centro(envoltura)).toBe("58%");
  });

  it("si falla una recarga conserva los datos y avisa sin vaciar la pantalla", async () => {
    let falla = false;
    const { envoltura } = await montar(async () => {
      if (falla) throw Object.assign(new Error("500"), { status: 500 });
      return metricas(0.25);
    });

    falla = true;
    await envoltura.get(".tarjeta-tareas").trigger("click");
    await flushPromises();

    expect(centro(envoltura)).toBe("58%");
    expect(envoltura.get(".hoy__aviso").text()).toBe("No se pudo cargar tu resumen del día.");
  });
});
