/**
 * Bloqueo con huella: con la sesión ya iniciada, la app pide la huella al abrirse y al volver
 * después de un rato. La primera vez se entra con correo y clave; la clave sigue sirviendo
 * si el sensor falla. En web (sin lector) nunca bloquea.
 */
import { readonly, ref, type Ref } from "vue";

import type { AuthPuerto, HuellaPuerto } from "../../aplicacion/puertos";
import type { AlmacenClaveValor } from "../../infraestructura/almacen-preferencias";

const CLAVE = "huella";
/** Salir un momento a otra app no vuelve a pedir la huella. */
export const AUSENCIA_BLOQUEO_MS = 60_000;

export interface Bloqueo {
  bloqueada: Readonly<Ref<boolean>>;
  /** El teléfono tiene un lector con una huella registrada. */
  disponible(): Promise<boolean>;
  activado(): Promise<boolean>;
  /** Encenderlo o apagarlo pide la huella; devuelve si se aplicó. */
  cambiar(activar: boolean): Promise<boolean>;
  /** Al arrancar: bloquea si hay una sesión que proteger. */
  revisar(): Promise<void>;
  alVolver(ausencia: number): Promise<void>;
  conHuella(): Promise<boolean>;
  /** Quita el bloqueo cuando se entró con la clave o ya no hay sesión. */
  liberar(): void;
}

export function crearBloqueo(
  huella: HuellaPuerto | undefined,
  almacen: AlmacenClaveValor,
  auth: Pick<AuthPuerto, "usuarioActual">,
): Bloqueo {
  const bloqueada = ref(false);

  async function activado(): Promise<boolean> {
    if (!huella) return false;
    const preferencia = await almacen.getItem(CLAVE);
    if (preferencia === "no") return false;
    // «si» bloquea aunque el sensor ya no responda: queda la clave. Sin elegir, viene
    // encendido en los teléfonos con una huella registrada.
    return preferencia === "si" || (await huella.disponible());
  }

  async function revisar(): Promise<void> {
    if ((await activado()) && (await auth.usuarioActual())) bloqueada.value = true;
  }

  return {
    bloqueada: readonly(bloqueada),
    disponible: async () => (huella ? huella.disponible() : false),
    activado,
    async cambiar(activar) {
      if (!huella || !(await huella.pedir())) return false;
      await almacen.setItem(CLAVE, activar ? "si" : "no");
      return true;
    },
    revisar,
    async alVolver(ausencia) {
      if (ausencia >= AUSENCIA_BLOQUEO_MS) await revisar();
    },
    async conHuella() {
      if (!huella || !(await huella.pedir())) return false;
      await almacen.setItem(CLAVE, "si");
      bloqueada.value = false;
      return true;
    },
    liberar() {
      bloqueada.value = false;
    },
  };
}
