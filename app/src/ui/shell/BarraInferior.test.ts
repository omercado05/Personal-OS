import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { MODULOS } from "../../modulos/registro";
import BarraInferior from "./BarraInferior.vue";
import { destinoDeModulo, destinoDeRuta } from "./destinos";

const Vacio = { template: "<div />" };

function montar(activo: string | null, fijados = MODULOS.slice(0, 3)) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:p(.*)*", component: Vacio }],
  });
  return mount(BarraInferior, {
    props: { fijados: fijados.map(destinoDeModulo), activo },
    global: { plugins: [router] },
  });
}

describe("BarraInferior", () => {
  it("muestra «Hoy», los 3 fijados y «Más», y marca el activo", () => {
    const barra = montar("proyectos");
    const enlaces = barra.findAll("a");
    expect(enlaces.map((a) => a.text())).toEqual([
      "Hoy",
      "Tareas",
      "Proyectos",
      "Conocimiento",
      "Más",
    ]);
    expect(barra.find('[aria-current="page"]').text()).toBe("Proyectos");
  });

  it("un módulo activo que no está fijado ilumina «Más»", () => {
    const barra = montar("conocimiento", MODULOS.slice(0, 2));
    expect(barra.find('[aria-current="page"]').text()).toBe("Más");
  });
});

describe("destinoDeRuta", () => {
  it("resuelve módulos, «Hoy» y «Más», y nada en acceso", () => {
    expect(destinoDeRuta("/tareas/7", MODULOS)?.id).toBe("tareas");
    expect(destinoDeRuta("/hoy", MODULOS)?.id).toBe("hoy");
    expect(destinoDeRuta("/mas", MODULOS)?.id).toBe("mas");
    expect(destinoDeRuta("/acceso", MODULOS)).toBeUndefined();
  });
});
