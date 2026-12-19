import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import NucleoHud from "./NucleoHud.vue";
import { configurarAnimaciones } from "./preferencia";

const ANILLOS = [
  { id: "tareas", color: "var(--tareas)", valor: 0.25, etiqueta: "Tareas" },
  { id: "proyectos", color: "var(--proyectos)", valor: 0.5, etiqueta: "Proyectos" },
  { id: "conocimiento", color: "var(--notas)", valor: 1, etiqueta: "Conocimiento" },
];

/** El offset puede venir del estilo en línea (GSAP) o del atributo SVG. */
function offsetDe(circulo: Element): number {
  const html = circulo as SVGElement;
  const valor = html.style.strokeDashoffset || circulo.getAttribute("stroke-dashoffset") || "";
  return Number.parseFloat(valor);
}

beforeEach(() => {
  // Nivel «minimas»: el trazo se fija sin animación y el test puede leer el valor final.
  configurarAnimaciones({ reduceMovimiento: () => true });
});

afterEach(() => {
  configurarAnimaciones({});
});

describe("NucleoHud", () => {
  it("renderiza un circle.anillo por cada anillo", () => {
    const envoltura = mount(NucleoHud, { props: { anillos: ANILLOS, centro: 58 } });
    expect(envoltura.findAll("circle.anillo")).toHaveLength(3);
    envoltura.unmount();
  });

  it("el anillo de radio 100 con valor 0.25 termina con offset 2π·100·0.75", async () => {
    const envoltura = mount(NucleoHud, { props: { anillos: ANILLOS, centro: 58 } });
    await envoltura.vm.$nextTick();

    const exterior = envoltura.findAll("circle.anillo").find((c) => c.attributes("r") === "100");
    expect(exterior).toBeDefined();
    expect(offsetDe(exterior!.element)).toBeCloseTo(2 * Math.PI * 100 * 0.75, 0);
    envoltura.unmount();
  });

  it("oculta el trazo de un anillo en 0 para que no quede un punto", () => {
    const anillos = [{ ...ANILLOS[0]!, valor: 0 }, ANILLOS[1]!];
    const envoltura = mount(NucleoHud, { props: { anillos, centro: 25 } });
    expect(envoltura.get('[data-id="tareas"]').classes()).toContain("anillo--vacio");
    expect(envoltura.get('[data-id="proyectos"]').classes()).not.toContain("anillo--vacio");
    envoltura.unmount();
  });

  it("actualiza el offset al cambiar el valor", async () => {
    const envoltura = mount(NucleoHud, { props: { anillos: ANILLOS, centro: 58 } });
    await envoltura.setProps({
      anillos: [{ ...ANILLOS[0]!, valor: 1 }, ANILLOS[1]!, ANILLOS[2]!],
    });
    const exterior = envoltura.findAll("circle.anillo")[0]!;
    expect(offsetDe(exterior.element)).toBeCloseTo(0, 0);
    envoltura.unmount();
  });

  it("con más de 3 anillos reduce el grosor y mantiene el exterior en radio 100", () => {
    const cinco = [
      ...ANILLOS,
      { id: "habitos", color: "var(--modulo-4)", valor: 0.1, etiqueta: "Hábitos" },
      { id: "finanzas", color: "var(--modulo-5)", valor: 0.9, etiqueta: "Finanzas" },
    ];
    const envoltura = mount(NucleoHud, { props: { anillos: cinco, centro: 40 } });
    const circulos = envoltura.findAll("circle.anillo");
    expect(circulos).toHaveLength(5);
    expect(circulos[0]!.attributes("r")).toBe("100");
    const grosor = Number(circulos[0]!.attributes("stroke-width"));
    expect(grosor).toBeLessThan(12);
    const radios = circulos.map((c) => Number(c.attributes("r")));
    expect(Math.min(...radios)).toBeGreaterThanOrEqual(40);
    envoltura.unmount();
  });
});
