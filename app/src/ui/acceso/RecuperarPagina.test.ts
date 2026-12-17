import { IonInput } from "@ionic/vue";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import type { AuthPuerto } from "../../aplicacion/puertos";
import { CLAVE_AUTH } from "./claves";
import RecuperarPagina from "./RecuperarPagina.vue";

function authFalso(): AuthPuerto {
  return {
    tokenAcceso: vi.fn(async () => null),
    renovar: vi.fn(async () => false),
    alExpirar: vi.fn(() => () => {}),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
    usuarioActual: vi.fn(async () => null),
    enviarCodigoRecuperacion: vi.fn(async () => {}),
    verificarCodigo: vi.fn(async () => {}),
    cambiarClave: vi.fn(async () => {}),
  };
}

function montar(auth: AuthPuerto) {
  const Vacio = { template: "<div />" };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/acceso", component: Vacio },
      { path: "/acceso/recuperar", component: RecuperarPagina },
      { path: "/hoy", component: Vacio },
    ],
  });
  return {
    router,
    envoltura: mount(RecuperarPagina, {
      global: { plugins: [router], provide: { [CLAVE_AUTH as symbol]: auth } },
    }),
  };
}

function etiquetas(envoltura: ReturnType<typeof mount>): string[] {
  return envoltura.findAllComponents(IonInput).map((c) => String(c.props("label")));
}

let actual: ReturnType<typeof mount> | null = null;
afterEach(() => {
  actual?.unmount();
  actual = null;
});

describe("RecuperarPagina", () => {
  it("muestra el campo «Correo» y, tras enviar, el campo «Código de 6 dígitos»", async () => {
    const auth = authFalso();
    const { envoltura } = montar(auth);
    actual = envoltura;

    expect(etiquetas(envoltura)).toEqual(["Correo"]);
    expect(envoltura.text()).toContain("Enviar código");

    envoltura.getComponent(IonInput).vm.$emit("update:modelValue", "yo@correo.com");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(auth.enviarCodigoRecuperacion).toHaveBeenCalledWith("yo@correo.com");
    expect(etiquetas(envoltura)).toEqual(["Código de 6 dígitos"]);
    expect(envoltura.text()).toContain("Verificar");
    expect(envoltura.text()).toContain("Reenviar código");
  });

  it("con un código incorrecto muestra el aviso y no pasa a la clave nueva", async () => {
    const auth = authFalso();
    vi.mocked(auth.verificarCodigo).mockRejectedValueOnce(new Error("otp_expired"));
    const { envoltura } = montar(auth);
    actual = envoltura;

    envoltura.getComponent(IonInput).vm.$emit("update:modelValue", "yo@correo.com");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    envoltura.getComponent(IonInput).vm.$emit("update:modelValue", "000000");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(envoltura.get("[role=alert]").text()).toBe(
      "El código no es válido o ya venció. Pide uno nuevo.",
    );
    expect(etiquetas(envoltura)).toEqual(["Código de 6 dígitos"]);
  });

  it("completa el flujo y entra a /hoy", async () => {
    const auth = authFalso();
    const { envoltura, router } = montar(auth);
    actual = envoltura;
    await router.push("/acceso/recuperar");

    envoltura.getComponent(IonInput).vm.$emit("update:modelValue", "yo@correo.com");
    await envoltura.get("form").trigger("submit");
    await flushPromises();
    envoltura.getComponent(IonInput).vm.$emit("update:modelValue", "123456");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(etiquetas(envoltura)).toEqual(["Clave nueva", "Repetir clave"]);
    const [clave, repetir] = envoltura.findAllComponents(IonInput);
    clave!.vm.$emit("update:modelValue", "claveSegura1");
    repetir!.vm.$emit("update:modelValue", "claveSegura1");
    await envoltura.get("form").trigger("submit");
    await flushPromises();

    expect(auth.cambiarClave).toHaveBeenCalledWith("claveSegura1");
    expect(router.currentRoute.value.path).toBe("/hoy");
  });
});
