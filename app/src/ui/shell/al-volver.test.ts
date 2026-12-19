import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { registrarFuenteCiclo } from "../animacion/ciclo-app";
import { alVolver, AUSENCIA_MINIMA_MS } from "./al-volver";

describe("alVolver", () => {
  let avisar: (activa: boolean) => void = () => {};
  let quitar: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    quitar = registrarFuenteCiclo((a) => {
      avisar = a;
      return () => {};
    });
  });
  afterEach(() => {
    quitar();
    vi.useRealTimers();
  });

  it("recarga una vez tras una ausencia larga y no tras una corta", () => {
    const recargar = vi.fn();
    const vista = mount({ setup: () => alVolver(recargar), template: "<i />" });

    avisar(false);
    vi.advanceTimersByTime(AUSENCIA_MINIMA_MS - 1);
    avisar(true);
    expect(recargar).not.toHaveBeenCalled();

    // Android manda la salida y el regreso dos veces (visibilidad y pause/resume).
    avisar(false);
    vi.advanceTimersByTime(AUSENCIA_MINIMA_MS);
    avisar(false);
    avisar(true);
    avisar(true);
    expect(recargar).toHaveBeenCalledOnce();

    vista.unmount();
    avisar(false);
    vi.advanceTimersByTime(AUSENCIA_MINIMA_MS);
    avisar(true);
    expect(recargar).toHaveBeenCalledOnce();
  });
});
