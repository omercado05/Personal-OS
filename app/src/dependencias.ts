/**
 * Composición de la app: aquí se eligen los adaptadores concretos (Supabase, API HTTP,
 * Preferencias) y se exponen con `provide/inject`. Es el único lugar que conoce a la vez
 * los puertos y sus implementaciones; el resto de la app solo pide `usarDependencias()`.
 */
import { inject, type InjectionKey } from "vue";

import type {
  AuthPuerto,
  AvisosPuerto,
  BusquedaPuerto,
  ConocimientoPuerto,
  DashboardPuerto,
  ProyectosPuerto,
  TareasPuerto,
} from "./aplicacion/puertos";
import {
  almacenPreferencias,
  type AlmacenClaveValor,
} from "./infraestructura/almacen-preferencias";
import { crearBusquedaApi } from "./infraestructura/api/busqueda.api";
import { crearClienteHttp } from "./infraestructura/api/cliente-http";
import { crearConocimientoApi } from "./infraestructura/api/conocimiento.api";
import { crearDashboardApi } from "./infraestructura/api/dashboard.api";
import { crearProyectosApi } from "./infraestructura/api/proyectos.api";
import { crearTareasApi } from "./infraestructura/api/tareas.api";
import { crearAuthSupabase } from "./infraestructura/auth/auth-supabase";
import { avisosNativos } from "./infraestructura/avisos";
import { huellaNativa } from "./infraestructura/huella";
import { crearBloqueo, type Bloqueo } from "./ui/acceso/bloqueo";

export interface Dependencias {
  auth: AuthPuerto;
  tareas: TareasPuerto;
  proyectos: ProyectosPuerto;
  conocimiento: ConocimientoPuerto;
  busqueda: BusquedaPuerto;
  dashboard: DashboardPuerto;
  /** Preferencias del dispositivo (módulos fijados, animaciones…). */
  almacen: AlmacenClaveValor;
  /** Bloqueo con huella al abrir la app. */
  bloqueo: Bloqueo;
  /** Solo en la app de Android. */
  avisos?: AvisosPuerto;
}

export const CLAVE_DEPENDENCIAS: InjectionKey<Dependencias> = Symbol("dependencias");

export function usarDependencias(): Dependencias {
  const deps = inject(CLAVE_DEPENDENCIAS, null);
  if (!deps) throw new Error("Falta provide(CLAVE_DEPENDENCIAS): el arranque no inyectó la app.");
  return deps;
}

/** Las variables `VITE_*` que necesita la app. */
export interface ConfigDependencias {
  apiUrl: string | undefined;
  supabaseUrl: string | undefined;
  supabaseClave: string | undefined;
}

export interface OpcionesDependencias {
  almacen?: AlmacenClaveValor;
  /** Para los tests: fabrica el puerto de auth sin tocar Supabase. */
  crearAuth?: (url: string, clave: string, almacen: AlmacenClaveValor) => AuthPuerto;
  fetchFn?: typeof fetch;
  crearAvisos?: typeof avisosNativos;
}

/** Falla al arrancar, con un mensaje claro, en vez de con un 404 raro en la primera llamada. */
function requerida(nombre: string, valor: string | undefined): string {
  const limpio = valor?.trim();
  if (!limpio) throw new Error(`Falta la variable ${nombre}: copia app/.env.example a .env.local.`);
  return limpio;
}

/** Al cerrar sesión, el teléfono deja de recibir los avisos de esa cuenta. */
function conAvisos(auth: AuthPuerto, avisos: AvisosPuerto): AuthPuerto {
  return {
    ...auth,
    async cerrarSesion() {
      // Antes de salir, mientras la sesión todavía sirve. Si falla, se sale igual.
      await avisos.desactivar().catch(() => {});
      await auth.cerrarSesion();
    },
  };
}

export function crearDependencias(
  config: ConfigDependencias,
  opciones: OpcionesDependencias = {},
): Dependencias {
  const apiUrl = requerida("VITE_API_URL", config.apiUrl);
  const supabaseUrl = requerida("VITE_SUPABASE_URL", config.supabaseUrl);
  const supabaseClave = requerida("VITE_SUPABASE_PUBLISHABLE_KEY", config.supabaseClave);

  const almacen = opciones.almacen ?? almacenPreferencias;
  const auth = (opciones.crearAuth ?? crearAuthSupabase)(supabaseUrl, supabaseClave, almacen);
  // El cliente HTTP pide el token a la sesión de Supabase y la renueva ante un 401.
  const http = crearClienteHttp(apiUrl, auth, opciones.fetchFn);
  const avisos = (opciones.crearAvisos ?? avisosNativos)(http);

  return {
    auth: avisos ? conAvisos(auth, avisos) : auth,
    avisos,
    bloqueo: crearBloqueo(huellaNativa(), almacen, auth),
    tareas: crearTareasApi(http),
    proyectos: crearProyectosApi(http),
    conocimiento: crearConocimientoApi(http),
    busqueda: crearBusquedaApi(http),
    dashboard: crearDashboardApi(http),
    almacen,
  };
}
