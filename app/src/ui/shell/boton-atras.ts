/**
 * Botón «atrás» de Android (foco de revisión 5).
 *
 * - Con un diálogo abierto, lo cierra.
 * - En un detalle o un formulario, vuelve a la pantalla anterior.
 * - En la raíz de un módulo (o de «Más», «Buscar», «Cuenta»), va a «Hoy».
 * - En la raíz de «Hoy», sale de la app.
 *
 * La decisión es una función pura (`decidirAtras`) para poder probarla sin Capacitor. El
 * manejo propio de Ionic (`hardwareBackButton`) se apaga en `main.ts`: si quedara encendido,
 * Ionic y este oyente reaccionarían los dos a la misma pulsación (cerrar el diálogo *y*
 * navegar, o volver dos pantallas).
 */
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import {
  actionSheetController,
  alertController,
  modalController,
  popoverController,
} from "@ionic/vue";
import type { Router } from "vue-router";

import { RUTA_INICIO } from "../acceso/guardia";

export type AccionAtras = "cerrar-dialogo" | "volver" | "ir-a-hoy" | "salir";

export interface EstadoAtras {
  ruta: string;
  puedeVolver: boolean;
  dialogoAbierto: boolean;
  raices: string[];
}

/** Rutas desde las que «atrás» no vuelve en el historial sino que sube a «Hoy» (o sale). */
const RAICES_FIJAS = ["/hoy", "/mas", "/buscar", "/cuenta"];

/** Raíces fijas más la ruta base de cada módulo del registro (`/tareas`, `/proyectos`…). */
export function raicesDeNavegacion(modulos: readonly { id: string }[]): string[] {
  return [...RAICES_FIJAS, ...modulos.map((m) => `/${m.id}`)];
}

/** `/tareas/?x=1` → `/tareas`: la consulta y la barra final no cambian de pantalla. */
function normalizar(ruta: string): string {
  const sinConsulta = ruta.split(/[?#]/)[0] ?? "";
  return sinConsulta.replace(/\/+$/, "") || "/";
}

export function decidirAtras(estado: EstadoAtras): AccionAtras {
  if (estado.dialogoAbierto) return "cerrar-dialogo";
  const ruta = normalizar(estado.ruta);
  if (ruta === RUTA_INICIO) return "salir";
  if (estado.raices.includes(ruta)) return "ir-a-hoy";
  // Un detalle abierto sin historial (p. ej. al restaurar la app) no tiene «anterior»:
  // subir a «Hoy» es mejor que cerrar la app de golpe.
  return estado.puedeVolver ? "volver" : "ir-a-hoy";
}

/** Lo que el botón necesita del mundo exterior; se sustituye en los tests. */
export interface EntornoAtras {
  /** Engancha el oyente de la pulsación. Devuelve cómo quitarlo. */
  escuchar: (oyente: () => void) => () => void;
  /** El diálogo de Ionic que está arriba de todo, si hay alguno. */
  dialogoSuperior: () => Promise<{ dismiss: () => Promise<unknown> } | undefined>;
  salir: () => void;
}

const CONTROLADORES = [alertController, actionSheetController, popoverController, modalController];

/** Entorno real: Capacitor App y los controladores de overlays de Ionic. */
export const entornoCapacitor: EntornoAtras = {
  escuchar: (oyente) => {
    const asa = App.addListener("backButton", oyente);
    return () => void asa.then((a) => a.remove());
  },
  dialogoSuperior: async () => {
    // `getTop()` también encuentra los overlays en línea (`<ion-modal :is-open>`).
    for (const controlador of CONTROLADORES) {
      const arriba = await controlador.getTop();
      if (arriba) return arriba;
    }
    return undefined;
  },
  salir: () => void App.exitApp(),
};

/**
 * Engancha el botón «atrás» de Android. En web no hace nada (no hay botón físico y el del
 * navegador ya lo maneja el historial). Devuelve la función para dejar de escuchar.
 */
export function registrarBotonAtras(
  router: Router,
  raices: string[],
  entorno: EntornoAtras | undefined = Capacitor.isNativePlatform() ? entornoCapacitor : undefined,
): () => void {
  if (!entorno) return () => {};
  return entorno.escuchar(() => {
    void (async () => {
      const dialogo = await entorno.dialogoSuperior();
      const accion = decidirAtras({
        ruta: router.currentRoute.value.fullPath,
        // vue-router guarda en `history.state.back` la entrada anterior, si la hay.
        puedeVolver: router.options.history.state.back != null,
        dialogoAbierto: dialogo !== undefined,
        raices,
      });
      if (accion === "cerrar-dialogo") await dialogo?.dismiss();
      else if (accion === "volver") router.back();
      else if (accion === "ir-a-hoy") await router.replace(RUTA_INICIO);
      else entorno.salir();
    })();
  });
}
