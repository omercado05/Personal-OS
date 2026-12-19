import { IonInput } from "@ionic/vue";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { ErrorAuth } from "../../aplicacion/acceso/errores";
import type { AuthPuerto } from "../../aplicacion/puertos";
import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import { configurarAnimaciones, useAnimaciones } from "../animacion/preferencia";
import CuentaPagina from "./CuentaPagina.vue";

const Vacio = { template: "<div />" };

function authFalso(): AuthPuerto {
  return {
    tokenAcceso: vi.fn(async () => "t"),
    renovar: vi.fn(async () => true),
    alExpirar: vi.fn(() => () => {}),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
    usuarioActual: vi.fn(async () => ({ email: "ana@ejemplo.com" })),
    enviarCodigoRecuperacion: vi.fn(async () => {}),
    verificarCodigo: vi.fn(async () => {}),
    cambiarClave: vi.fn(async () => {}),
  };
}

function bloqueoFalso(opciones: { disponible?: boolean; acepta?: boolean } = {}) {
  return {
    disponible: vi.fn(async () => opciones.disponible ?? false),
    activado: vi.fn(async () => true),
    cambiar: vi.fn(async () => opciones.acepta ?? true),
  };
}

async function montar(auth: AuthPuerto, bloqueo = bloqueoFalso()) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/cuenta", component: CuentaPagina },
      { path: "/acceso", component: Vacio },
    ],
  });
  await router.push("/cuenta");
  const envoltura = mount(CuentaPagina, {
    global: {
      plugins: [router],
      provide: { [CLAVE_DEPENDENCIAS as symbol]: { auth, bloqueo } as unknown as Dependencias },
    },
    attachTo: document.body,
  });
  actual = envoltura;
  await flushPromises();
  return { envoltura, router };
}

function boton(envoltura: ReturnType<typeof mount>, texto: string) {
  const encontrado = envoltura.findAll("button, ion-button").find((b) => b.text() === texto);
  if (!encontrado) throw new Error(`No hay botón «${texto}»`);
  return encontrado;
}

/** Escribe en los `ion-input` de clave (en jsdom no hay input nativo dentro). */
async function escribirClaves(envoltura: ReturnType<typeof mount>, clave: string, repetir: string) {
  const [campoClave, campoRepetir] = envoltura.findAllComponents(IonInput);
  if (!campoClave || !campoRepetir) throw new Error("Faltan los campos de clave");
  campoClave.vm.$emit("update:modelValue", clave);
  campoRepetir.vm.$emit("update:modelValue", repetir);
  await flushPromises();
}

let actual: ReturnType<typeof mount> | null = null;
const guardado = new Map<string, string>();

beforeEach(() => {
  guardado.clear();
  configurarAnimaciones({
    plataforma: "web",
    reduceMovimiento: () => false,
    alCambiarReduccion: () => () => {},
    almacen: {
      leer: async (c) => guardado.get(c) ?? null,
      guardar: async (c, v) => void guardado.set(c, v),
    },
  });
});

afterEach(() => {
  actual?.unmount();
  actual = null;
  document.body.innerHTML = "";
});

describe("CuentaPagina", () => {
  it("muestra el correo de la sesión", async () => {
    const { envoltura } = await montar(authFalso());
    expect(envoltura.text()).toContain("ana@ejemplo.com");
  });

  it("cambia la clave con la sesión actual y avisa al terminar", async () => {
    const auth = authFalso();
    const { envoltura } = await montar(auth);

    await boton(envoltura, "Cambiar clave").trigger("click");
    await escribirClaves(envoltura, "nueva-clave-1", "nueva-clave-1");
    await envoltura.find("form").trigger("submit");
    await flushPromises();

    expect(auth.cambiarClave).toHaveBeenCalledWith("nueva-clave-1");
    expect(auth.enviarCodigoRecuperacion).not.toHaveBeenCalled();
    expect(envoltura.text()).toContain("Tu clave quedó cambiada.");
    expect(envoltura.find("form").exists()).toBe(false);
  });

  it("si las claves no coinciden no llama a la API", async () => {
    const auth = authFalso();
    const { envoltura } = await montar(auth);

    await boton(envoltura, "Cambiar clave").trigger("click");
    await escribirClaves(envoltura, "nueva-clave-1", "otra-clave-2");
    await envoltura.find("form").trigger("submit");
    await flushPromises();

    expect(auth.cambiarClave).not.toHaveBeenCalled();
    expect(envoltura.text()).toContain("Las claves no coinciden.");
  });

  it("si la sesión ya no sirve para cambiar la clave, manda al login con el aviso", async () => {
    const auth = authFalso();
    vi.mocked(auth.cambiarClave).mockRejectedValueOnce(new ErrorAuth("SIN_SESION"));
    const { envoltura, router } = await montar(auth);

    await boton(envoltura, "Cambiar clave").trigger("click");
    await escribirClaves(envoltura, "nueva-clave-1", "nueva-clave-1");
    await envoltura.find("form").trigger("submit");
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/acceso");
    expect(router.currentRoute.value.query).toEqual({ motivo: "expirada", volver: "/cuenta" });
  });

  it("marca el nivel de animaciones vigente y guarda el elegido", async () => {
    const { envoltura } = await montar(authFalso());
    const opciones = envoltura.findAll<HTMLInputElement>('input[type="radio"]');
    expect(opciones.map((o) => o.element.value)).toEqual(["completas", "suaves", "minimas"]);
    expect(opciones[0]?.element.checked).toBe(true);

    await opciones[1]?.setValue(true);
    await flushPromises();
    expect(useAnimaciones().nivel.value).toBe("suaves");
    expect(guardado.get("animaciones")).toBe("suaves");
  });

  it("cierra la sesión y vuelve al login", async () => {
    const auth = authFalso();
    const { envoltura, router } = await montar(auth);

    await boton(envoltura, "Cerrar sesión").trigger("click");
    await flushPromises();

    expect(auth.cerrarSesion).toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe("/acceso");
  });
});

describe("Cuenta: huella", () => {
  it("no aparece si el dispositivo no tiene lector", async () => {
    const { envoltura } = await montar(authFalso());
    expect(envoltura.find("input[type=checkbox]").exists()).toBe(false);
  });

  it("se apaga al confirmar la huella y sigue encendida si no se confirma", async () => {
    for (const acepta of [true, false]) {
      const bloqueo = bloqueoFalso({ disponible: true, acepta });
      const { envoltura } = await montar(authFalso(), bloqueo);
      const casilla = envoltura.get<HTMLInputElement>("input[type=checkbox]");
      expect(casilla.element.checked).toBe(true);
      await casilla.setValue(false);
      await flushPromises();
      expect(bloqueo.cambiar).toHaveBeenCalledWith(false);
      expect(casilla.element.checked).toBe(!acepta);
      envoltura.unmount();
    }
  });
});
