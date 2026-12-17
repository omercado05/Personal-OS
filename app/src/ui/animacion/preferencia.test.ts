import { afterEach, describe, expect, it } from "vitest";

import {
  type AlmacenPreferencias,
  CLAVE_ANIMACIONES,
  cargarPreferenciaAnimaciones,
  configurarAnimaciones,
  nivelPorDefecto,
  useAnimaciones,
} from "./preferencia";

function almacenEnMemoria(inicial: Record<string, string> = {}): AlmacenPreferencias & {
  datos: Record<string, string>;
} {
  const datos = { ...inicial };
  return {
    datos,
    leer: async (clave) => datos[clave] ?? null,
    guardar: async (clave, valor) => {
      datos[clave] = valor;
    },
  };
}

afterEach(() => {
  configurarAnimaciones({});
});

describe("nivelPorDefecto", () => {
  it("da completas en web sin reducción de movimiento", () => {
    expect(nivelPorDefecto("web", false)).toBe("completas");
  });

  it("da suaves en Android sin reducción de movimiento", () => {
    expect(nivelPorDefecto("android", false)).toBe("suaves");
  });

  it("da mínimas si el sistema pide reducir movimiento", () => {
    expect(nivelPorDefecto("android", true)).toBe("minimas");
    expect(nivelPorDefecto("web", true)).toBe("minimas");
  });
});

describe("useAnimaciones", () => {
  it("con reducción de movimiento activa, elegir completas deja el nivel en mínimas", async () => {
    const almacen = almacenEnMemoria();
    configurarAnimaciones({ almacen, reduceMovimiento: () => true });
    const { nivel, elegir } = useAnimaciones();

    await elegir("completas");

    expect(nivel.value).toBe("minimas");
    // La elección del usuario se guarda igual: vale en cuanto el sistema deje de pedir reducción.
    expect(almacen.datos[CLAVE_ANIMACIONES]).toBe("completas");
  });

  it("sin reducción usa el nivel por defecto de la plataforma y luego el elegido", async () => {
    const almacen = almacenEnMemoria();
    configurarAnimaciones({ almacen, plataforma: "android", reduceMovimiento: () => false });
    const { nivel, elegir } = useAnimaciones();

    expect(nivel.value).toBe("suaves");
    await elegir("completas");
    expect(nivel.value).toBe("completas");
    expect(almacen.datos[CLAVE_ANIMACIONES]).toBe("completas");
  });

  it("carga la preferencia guardada e ignora valores inválidos", async () => {
    configurarAnimaciones({
      almacen: almacenEnMemoria({ [CLAVE_ANIMACIONES]: "minimas" }),
      reduceMovimiento: () => false,
    });
    await cargarPreferenciaAnimaciones();
    expect(useAnimaciones().nivel.value).toBe("minimas");

    configurarAnimaciones({
      almacen: almacenEnMemoria({ [CLAVE_ANIMACIONES]: "explosivas" }),
      plataforma: "web",
      reduceMovimiento: () => false,
    });
    await cargarPreferenciaAnimaciones();
    expect(useAnimaciones().nivel.value).toBe("completas");
  });

  it("sigue los cambios de la reducción de movimiento del sistema", () => {
    let avisar: (reduce: boolean) => void = () => {};
    configurarAnimaciones({
      almacen: almacenEnMemoria(),
      plataforma: "web",
      reduceMovimiento: () => false,
      alCambiarReduccion: (cb) => {
        avisar = cb;
        return () => {};
      },
    });
    const { nivel } = useAnimaciones();
    expect(nivel.value).toBe("completas");
    avisar(true);
    expect(nivel.value).toBe("minimas");
  });
});
