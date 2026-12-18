/**
 * Avisos entre los dos paneles de `DosPaneles`: la lista queda montada mientras el panel
 * derecho cambia, así que las pantallas de ese panel avisan con `usarAvisoCambio()` al crear,
 * editar o borrar, y la lista se suscribe con `alCambiarDatos(recargar)`.
 *
 * Fuera de `DosPaneles` (pantallas angostas, tests de una página) no hay canal y ambas son
 * inocuas: ahí la lista se monta de nuevo en cada visita y carga lo último.
 */
import { inject, onBeforeUnmount, provide, type InjectionKey } from "vue";

type Recarga = () => void;

const CLAVE_CAMBIOS: InjectionKey<Set<Recarga>> = Symbol("cambios-dos-paneles");

/** Lo llama `DosPaneles`: abre el canal de avisos entre sus dos paneles. */
export function proveerCambios(): void {
  provide(CLAVE_CAMBIOS, new Set());
}

/** Para las pantallas del panel derecho: devuelve cómo avisar que los datos cambiaron. */
export function usarAvisoCambio(): () => void {
  const oyentes = inject(CLAVE_CAMBIOS, null);
  return () => oyentes?.forEach((recargar) => recargar());
}

/** Para la lista: `recargar` corre cada vez que el panel de al lado cambia datos. */
export function alCambiarDatos(recargar: Recarga): void {
  const oyentes = inject(CLAVE_CAMBIOS, null);
  if (!oyentes) return;
  oyentes.add(recargar);
  onBeforeUnmount(() => oyentes.delete(recargar));
}
