import { IonInput } from "@ionic/vue";
import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import { ErrorAuth } from "../../aplicacion/acceso/errores";
import { CLAVE_DEPENDENCIAS, type Dependencias } from "../../dependencias";
import BloqueoHuella from "./BloqueoHuella.vue";

async function montar(acepta: boolean) {
  const auth = {
    usuarioActual: vi.fn(async () => ({ email: "ana@ejemplo.com" })),
    iniciarSesion: vi.fn(async () => {}),
    cerrarSesion: vi.fn(async () => {}),
  };
  const bloqueo = { conHuella: vi.fn(async () => acepta), liberar: vi.fn() };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:r(.*)*", component: { template: "<div />" } }],
  });
  const vista = mount(BloqueoHuella, {
    global: {
      plugins: [router],
      provide: { [CLAVE_DEPENDENCIAS as symbol]: { auth, bloqueo } as unknown as Dependencias },
    },
  });
  await flushPromises();
  const boton = (texto: string) =>
    vista.findAll("ion-button").find((b) => b.text().trim() === texto)!;
  async function entrarConClave(clave: string) {
    await boton("Usar mi clave").trigger("click");
    vista.getComponent(IonInput).vm.$emit("update:modelValue", clave);
    await vista.get("form").trigger("submit");
    await flushPromises();
  }
  return { vista, auth, bloqueo, router, boton, entrarConClave };
}

describe("BloqueoHuella", () => {
  it("pide la huella al aparecer", async () => {
    const { bloqueo, vista } = await montar(true);
    expect(bloqueo.conHuella).toHaveBeenCalledOnce();
    expect(vista.find("[role=alert]").exists()).toBe(false);
  });

  it("si la huella falla, entra con la clave de la misma cuenta sin cerrar sesión", async () => {
    const { vista, auth, bloqueo, entrarConClave } = await montar(false);
    expect(vista.get("[role=alert]").text()).toContain("No se confirmó tu huella");
    await entrarConClave("mi-clave");
    expect(auth.iniciarSesion).toHaveBeenCalledWith("ana@ejemplo.com", "mi-clave");
    expect(bloqueo.liberar).toHaveBeenCalled();
    expect(auth.cerrarSesion).not.toHaveBeenCalled();
  });

  it("con la clave mal escrita sigue bloqueada", async () => {
    const { vista, auth, bloqueo, entrarConClave } = await montar(false);
    auth.iniciarSesion.mockRejectedValue(new ErrorAuth("CREDENCIALES"));
    await entrarConClave("otra");
    expect(vista.get("[role=alert]").text()).toContain("incorrectos");
    expect(bloqueo.liberar).not.toHaveBeenCalled();
  });

  it("se puede cerrar la sesión para llegar al login", async () => {
    const { auth, bloqueo, router, boton } = await montar(false);
    await boton("Usar mi clave").trigger("click");
    await boton("Cerrar sesión").trigger("click");
    await flushPromises();
    expect(auth.cerrarSesion).toHaveBeenCalled();
    expect(router.currentRoute.value.path).toBe("/acceso");
    expect(bloqueo.liberar).toHaveBeenCalled();
  });
});
