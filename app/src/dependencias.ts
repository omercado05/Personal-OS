/**
 * Composición de la app: aquí se eligen los adaptadores concretos (Supabase, API HTTP,
 * Preferencias) y se exponen con `provide/inject`. Es el único lugar que conoce a la vez
 * los puertos y sus implementaciones; el resto de la app solo pide `usarDependencias()`.
 */
import { inject, type InjectionKey } from "vue";

import type {
  AuthPuerto,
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

export interface Dependencias {
  auth: AuthPuerto;
  tareas: TareasPuerto;
  proyectos: ProyectosPuerto;
  conocimiento: ConocimientoPuerto;
  busqueda: BusquedaPuerto;
  dashboard: DashboardPuerto;
  /** Preferencias del dispositivo (módulos fijados, animaciones…). */
  almacen: AlmacenClaveValor;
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
}

/** Falla al arrancar, con un mensaje claro, en vez de con un 404 raro en la primera llamada. */
function requerida(nombre: string, valor: string | undefined): string {
  const limpio = valor?.trim();
  if (!limpio) throw new Error(`Falta la variable ${nombre}: copia app/.env.example a .env.local.`);
  return limpio;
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

  return {
    auth,
    tareas: crearTareasApi(http),
    proyectos: crearProyectosApi(http),
    conocimiento: crearConocimientoApi(http),
    busqueda: crearBusquedaApi(http),
    dashboard: crearDashboardApi(http),
    almacen,
  };
}
