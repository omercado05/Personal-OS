/**
 * Clave de `provide/inject` para el puerto de autenticación. El arranque (Tarea 5) hace
 * `app.provide(CLAVE_AUTH, auth)`; las pantallas de acceso la leen con `usarAuth()`.
 */
import { inject, type InjectionKey } from "vue";

import type { AuthPuerto } from "../../aplicacion/puertos";

export const CLAVE_AUTH: InjectionKey<AuthPuerto> = Symbol("auth");

export function usarAuth(): AuthPuerto {
  const auth = inject(CLAVE_AUTH, null);
  if (!auth) throw new Error("Falta provide(CLAVE_AUTH): el arranque no inyectó la autenticación.");
  return auth;
}
