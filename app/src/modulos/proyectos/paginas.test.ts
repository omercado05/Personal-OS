import { IonAlert, IonInput } from "@ionic/vue";
import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MENSAJE_URL } from "../../aplicacion/proyectos/formulario";
import DetallePagina from "./DetallePagina.vue";
import { fichaProyectos } from "./ficha";
import FormularioPagina from "./FormularioPagina.vue";
import ListaPagina from "./ListaPagina.vue";
import {
  metricas,
  montarEnRuta,
  proyecto,
  proyectosFalso,
  sinAnimaciones,
  tarea,
  tareasFalso,
} from "./prueba-utiles";
import TarjetaHoy from "./TarjetaHoy.vue";

beforeEach(sinAnimaciones);

const PROYECTOS = [
  proyecto({ id: "1", name: "Personal OS", technologies: ["vue", "ionic"] }),
  proyecto({ id: "2", name: "Asadero POS", status: "completed" }),
];

describe("ficha de Proyectos", () => {
  it("declara las cuatro rutas, la tarjeta de «Hoy» y la búsqueda", () => {
    expect(fichaProyectos.rutas.map((r) => r.path)).toEqual([
      "/proyectos",
      "/proyectos/nuevo",
      "/proyectos/:id",
      "/proyectos/:id/editar",
    ]);
    expect(fichaProyectos.tarjetaHoy).toBeDefined();
    expect(fichaProyectos.busqueda).toEqual({ tipo: "projects", etiqueta: "Proyectos" });
  });
});

describe("ListaPagina", () => {
  it("lista los proyectos con sus tecnologías y filtra por estado con los chips", async () => {
    const puerto = proyectosFalso(PROYECTOS);
    const { envoltura, router } = await montarEnRuta(ListaPagina, "/proyectos", {
      proyectos: puerto,
    });

    expect(envoltura.text()).toContain("Personal OS");
    expect(envoltura.text()).toContain("Asadero POS");
    expect(envoltura.text()).toContain("ionic");
    expect(envoltura.text()).toContain("1 en curso");

    await envoltura.get('[data-estado="completed"]').trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.query.estado).toBe("completed");
    expect(puerto.listar).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: "completed" }),
    );
    expect(envoltura.text()).not.toContain("Personal OS");
    expect(envoltura.get('[data-estado="completed"]').attributes("aria-pressed")).toBe("true");
  });

  it("sin conexión lo dice y «Reintentar» vuelve a pedir la lista", async () => {
    const puerto = proyectosFalso(PROYECTOS);
    vi.mocked(puerto.listar).mockRejectedValueOnce(
      Object.assign(new Error("sin red"), { status: 0, code: "SIN_CONEXION" }),
    );
    const { envoltura } = await montarEnRuta(ListaPagina, "/proyectos", { proyectos: puerto });

    expect(envoltura.get('[role="alert"]').text()).toContain("No hay conexión");

    const reintentar = envoltura.findAll("button").find((b) => b.text() === "Reintentar");
    await reintentar!.trigger("click");
    await flushPromises();

    expect(envoltura.text()).toContain("Personal OS");
  });

  it("sin proyectos invita a crear el primero", async () => {
    const { envoltura } = await montarEnRuta(ListaPagina, "/proyectos", {
      proyectos: proyectosFalso([]),
    });
    expect(envoltura.text()).toContain("Todavía no hay proyectos.");
    expect(envoltura.text()).toContain("Crear el primero");
  });
});

describe("DetallePagina", () => {
  it("muestra la descripción, enlaces, tecnologías y las tareas del proyecto", async () => {
    const tareas = tareasFalso([
      tarea({ id: "10", title: "Diseñar la ficha", status: "COMPLETED" }),
      tarea({ id: "11", title: "Probar en Android" }),
    ]);
    const { envoltura } = await montarEnRuta(DetallePagina, "/proyectos/1", {
      proyectos: proyectosFalso([
        proyecto({
          id: "1",
          name: "Personal OS",
          description: "Línea 1\nLínea 2",
          url: "https://app.ejemplo.com",
          technologies: ["vue", "ionic"],
        }),
      ]),
      tareas,
    });

    expect(tareas.listar).toHaveBeenCalledWith(expect.objectContaining({ projectId: "1" }));
    expect(envoltura.get("h1").text()).toBe("Personal OS");
    expect(envoltura.text()).toContain("Línea 1\nLínea 2");
    expect(envoltura.get('a[href="https://app.ejemplo.com"]').attributes("rel")).toContain(
      "noopener",
    );
    expect(envoltura.findAll(".pry__tec").map((c) => c.text())).toEqual(["vue", "ionic"]);
    // Pendientes primero.
    expect(envoltura.findAll(".det__tarea-titulo").map((t) => t.text())).toEqual([
      "Probar en Android",
      "Diseñar la ficha",
    ]);
    expect(envoltura.text()).toContain("1 de 2 hechas · 50%");
  });

  it("borra tras confirmar y vuelve a la lista", async () => {
    const puerto = proyectosFalso([proyecto({ id: "1" })]);
    const { envoltura, router } = await montarEnRuta(DetallePagina, "/proyectos/1", {
      proyectos: puerto,
      tareas: tareasFalso(),
    });

    await envoltura
      .findAll("button")
      .find((b) => b.text().includes("Borrar"))!
      .trigger("click");
    const alerta = envoltura.getComponent(IonAlert);
    expect(alerta.props("isOpen")).toBe(true);
    expect(puerto.borrar).not.toHaveBeenCalled();

    const botones = alerta.props("buttons") as { text: string; handler?: () => void }[];
    botones.find((b) => b.text === "Borrar")!.handler!();
    await flushPromises();

    expect(puerto.borrar).toHaveBeenCalledWith("1");
    expect(router.currentRoute.value.path).toBe("/proyectos");
  });

  it("si el proyecto ya no existe lo explica y ofrece volver", async () => {
    const { envoltura } = await montarEnRuta(DetallePagina, "/proyectos/404", {
      proyectos: proyectosFalso([]),
      tareas: tareasFalso(),
    });
    expect(envoltura.text()).toContain("Este proyecto ya no existe.");
    expect(envoltura.text()).toContain("Ver proyectos");
  });
});

describe("FormularioPagina", () => {
  function escribir(
    envoltura: Awaited<ReturnType<typeof montarEnRuta>>["envoltura"],
    etiqueta: string,
    valor: string,
  ) {
    const campo = envoltura
      .findAllComponents(IonInput)
      .find((c) => String(c.props("label")).startsWith(etiqueta));
    campo!.vm.$emit("update:modelValue", valor);
  }

  it("no envía con errores y los muestra en cada campo", async () => {
    const puerto = proyectosFalso();
    const { envoltura } = await montarEnRuta(FormularioPagina, "/proyectos/nuevo", {
      proyectos: puerto,
    });

    escribir(envoltura, "URL", "nota");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(puerto.crear).not.toHaveBeenCalled();
    expect(envoltura.get('[role="alert"]').text()).toBe("Revisa los campos marcados.");
    const url = envoltura
      .findAllComponents(IonInput)
      .find((c) => c.props("label") === "URL (opcional)");
    expect(url!.props("errorText")).toBe(MENSAJE_URL);
  });

  it("crea el proyecto con las tecnologías normalizadas y abre su detalle", async () => {
    const puerto = proyectosFalso();
    const { envoltura, router } = await montarEnRuta(FormularioPagina, "/proyectos/nuevo", {
      proyectos: puerto,
    });

    escribir(envoltura, "Nombre", "  Personal OS ");
    escribir(envoltura, "Tecnologías", "Vue, vue, Ionic");
    await envoltura.get('[data-estado="in_progress"]').trigger("click");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(puerto.crear).toHaveBeenCalledWith({
      name: "Personal OS",
      description: null,
      status: "in_progress",
      url: null,
      repositoryUrl: null,
      technologies: ["vue", "ionic"],
    });
    expect(router.currentRoute.value.path).toBe("/proyectos/99");
  });

  it("al editar carga los valores y guarda con actualizar", async () => {
    const puerto = proyectosFalso([
      proyecto({ id: "1", name: "Asadero POS", technologies: ["vue", "ts"] }),
    ]);
    const { envoltura, router } = await montarEnRuta(FormularioPagina, "/proyectos/1/editar", {
      proyectos: puerto,
    });

    const nombre = envoltura.findAllComponents(IonInput).find((c) => c.props("label") === "Nombre");
    expect(nombre!.props("modelValue")).toBe("Asadero POS");
    expect(envoltura.text()).toContain("Guardar cambios");

    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(puerto.actualizar).toHaveBeenCalledWith(
      "1",
      expect.objectContaining({ name: "Asadero POS", technologies: ["vue", "ts"] }),
    );
    expect(router.currentRoute.value.path).toBe("/proyectos/1");
  });
});

describe("TarjetaHoy", () => {
  it("muestra el proyecto en progreso más reciente y el avance de sus tareas", async () => {
    const { envoltura } = await montarEnRuta(
      TarjetaHoy,
      "/hoy",
      {
        proyectos: proyectosFalso([
          proyecto({ id: "1", name: "Viejo", updatedAt: "2026-10-01T10:00:00Z" }),
          proyecto({ id: "3", name: "Personal OS", updatedAt: "2026-12-16T10:00:00Z" }),
          proyecto({
            id: "2",
            name: "Hecho",
            status: "completed",
            updatedAt: "2026-12-17T10:00:00Z",
          }),
        ]),
      },
      { metricas: metricas(7, 20) },
    );

    expect(envoltura.get("a").text()).toBe("Personal OS");
    expect(envoltura.get("a").attributes("href")).toBe("/proyectos/3");
    expect(envoltura.text()).toContain("35%");
    expect(envoltura.text()).toContain("7 de 20 tareas hechas");
  });

  it("sin proyectos en progreso lo dice y enlaza a la lista", async () => {
    const { envoltura } = await montarEnRuta(
      TarjetaHoy,
      "/hoy",
      { proyectos: proyectosFalso([]) },
      { metricas: metricas(0, 0) },
    );
    expect(envoltura.text()).toContain("No tienes proyectos en progreso.");
    expect(envoltura.get("a").attributes("href")).toBe("/proyectos");
  });
});
