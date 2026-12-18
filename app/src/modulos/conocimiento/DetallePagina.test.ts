import { alertController } from "@ionic/vue";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import DetallePagina from "./DetallePagina.vue";
import { errorApi, montar, nota, puertoFalso } from "./prueba-utiles";

// `ion-alert` no se puede presentar en jsdom: se captura la configuración para pulsar sus
// botones a mano.
vi.mock("@ionic/vue", async (original) => ({
  ...(await original<typeof import("@ionic/vue")>()),
  alertController: { create: vi.fn() },
}));

interface BotonAlerta {
  text: string;
  role?: string;
  handler?: () => void;
}

let actual: VueWrapper | null = null;
afterEach(() => {
  actual?.unmount();
  actual = null;
  vi.mocked(alertController.create).mockReset();
});

async function abrir(puerto = puertoFalso(), ruta = "/conocimiento/7") {
  const { envoltura, router } = await montar(DetallePagina, ruta, puerto);
  actual = envoltura as VueWrapper;
  await flushPromises();
  return { envoltura, router, puerto };
}

describe("DetallePagina", () => {
  it("muestra la nota y su contenido como texto plano, con los saltos de línea", async () => {
    const puerto = puertoFalso();
    const peligroso = 'Línea 1\nLínea 2 <img src=x onerror="alert(1)"><script>alert(2)</script>';
    vi.mocked(puerto.obtener).mockResolvedValue(
      nota({ id: "7", title: "Permisos", category: "Linux", tags: ["ubuntu"], content: peligroso }),
    );
    const { envoltura } = await abrir(puerto);

    expect(puerto.obtener).toHaveBeenCalledWith("7");
    expect(envoltura.get("h1").text()).toBe("Permisos");
    expect(envoltura.text()).toContain("Linux");
    expect(envoltura.text()).toContain("#ubuntu");
    const texto = envoltura.get(".detalle__texto");
    // El HTML de la nota llega escapado: ni imagen ni script en el DOM.
    expect(texto.element.textContent).toBe(peligroso);
    expect(envoltura.find(".detalle__texto img").exists()).toBe(false);
    expect(envoltura.find(".detalle__texto script").exists()).toBe(false);
    expect(envoltura.get('a[href="/conocimiento/7/editar"]').text()).toContain("Editar");
  });

  it("si la nota no existe lo dice y ofrece volver, sin «Reintentar»", async () => {
    const puerto = puertoFalso();
    vi.mocked(puerto.obtener).mockRejectedValue(errorApi(404, "NOT_FOUND"));
    const { envoltura } = await abrir(puerto);

    expect(envoltura.get('[role="alert"]').text()).toContain("Esta nota no existe o ya se borró.");
    expect(envoltura.text()).toContain("Volver a Conocimiento");
    expect(envoltura.text()).not.toContain("Reintentar");
  });

  it("borrar pide confirmación y, al aceptar, borra y vuelve a la lista", async () => {
    const presentar = vi.fn(async () => {});
    let botones: BotonAlerta[] = [];
    vi.mocked(alertController.create).mockImplementation(async (opciones) => {
      botones = (opciones?.buttons ?? []) as BotonAlerta[];
      return { present: presentar } as unknown as HTMLIonAlertElement;
    });
    const { envoltura, router, puerto } = await abrir();

    const borrar = envoltura.findAll("button").find((b) => b.text().includes("Borrar"));
    await borrar?.trigger("click");
    await flushPromises();
    expect(presentar).toHaveBeenCalled();
    expect(puerto.borrar).not.toHaveBeenCalled();
    expect(botones.map((b) => b.text)).toEqual(["Cancelar", "Borrar"]);

    botones.find((b) => b.role === "destructive")?.handler?.();
    await flushPromises();
    expect(puerto.borrar).toHaveBeenCalledWith("7");
    // La pantalla destino se carga diferida: la navegación termina un poco después.
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/conocimiento"));
  });

  it("si el borrado falla se queda en la nota y muestra el error", async () => {
    let botones: BotonAlerta[] = [];
    vi.mocked(alertController.create).mockImplementation(async (opciones) => {
      botones = (opciones?.buttons ?? []) as BotonAlerta[];
      return { present: async () => {} } as unknown as HTMLIonAlertElement;
    });
    const puerto = puertoFalso();
    vi.mocked(puerto.borrar).mockRejectedValue(errorApi(0, "SIN_CONEXION"));
    const { envoltura, router } = await abrir(puerto);

    await envoltura
      .findAll("button")
      .find((b) => b.text().includes("Borrar"))
      ?.trigger("click");
    await flushPromises();
    botones.find((b) => b.role === "destructive")?.handler?.();
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/conocimiento/7");
    expect(envoltura.get(".detalle__error").text()).toContain("No hay conexión.");
  });
});
