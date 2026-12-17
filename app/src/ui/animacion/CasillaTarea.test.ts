import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";

import CasillaTarea from "./CasillaTarea.vue";
import { configurarAnimaciones } from "./preferencia";

afterEach(() => {
  configurarAnimaciones({});
});

describe("CasillaTarea", () => {
  it("es una casilla accesible que emite alternar al pulsarla", async () => {
    const envoltura = mount(CasillaTarea, {
      props: { hecha: false, etiqueta: "Completar informe" },
    });
    const boton = envoltura.get("button");
    expect(boton.attributes("role")).toBe("checkbox");
    expect(boton.attributes("aria-checked")).toBe("false");
    expect(boton.attributes("aria-label")).toBe("Completar informe");

    await boton.trigger("click");
    expect(envoltura.emitted("alternar")).toHaveLength(1);
    envoltura.unmount();
  });

  it("al completar lanza 14 chispas en completas", async () => {
    configurarAnimaciones({ plataforma: "web", reduceMovimiento: () => false });
    const envoltura = mount(CasillaTarea, { props: { hecha: false }, attachTo: document.body });
    await envoltura.get("button").trigger("click");
    expect(envoltura.findAll(".chispa")).toHaveLength(14);
    envoltura.unmount();
    // Al desmontar no quedan partículas sueltas en el documento.
    expect(document.querySelectorAll(".chispa")).toHaveLength(0);
  });

  it("no lanza chispas en mínimas ni al desmarcar", async () => {
    configurarAnimaciones({ reduceMovimiento: () => true });
    const minimas = mount(CasillaTarea, { props: { hecha: false } });
    await minimas.get("button").trigger("click");
    expect(minimas.findAll(".chispa")).toHaveLength(0);
    minimas.unmount();

    configurarAnimaciones({ plataforma: "web", reduceMovimiento: () => false });
    const hecha = mount(CasillaTarea, { props: { hecha: true } });
    await hecha.get("button").trigger("click");
    expect(hecha.findAll(".chispa")).toHaveLength(0);
    expect(hecha.emitted("alternar")).toHaveLength(1);
    hecha.unmount();
  });

  it("no emite si está deshabilitada", async () => {
    const envoltura = mount(CasillaTarea, { props: { hecha: false, deshabilitada: true } });
    await envoltura.get("button").trigger("click");
    expect(envoltura.emitted("alternar")).toBeUndefined();
    envoltura.unmount();
  });
});
