import { onBeforeUnmount, ref, type Ref } from "vue";

/** A partir de este ancho la barra inferior pasa a ser una columna lateral (spec 7.3). */
export const ANCHO_AMPLIO = 992;

/** `true` mientras la ventana mida al menos `ANCHO_AMPLIO` px. */
export function useAnchoAmplio(): Ref<boolean> {
  const consulta =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(`(min-width: ${ANCHO_AMPLIO}px)`)
      : null;
  const amplio = ref(consulta?.matches ?? false);
  const oyente = (e: MediaQueryListEvent) => (amplio.value = e.matches);
  consulta?.addEventListener("change", oyente);
  onBeforeUnmount(() => consulta?.removeEventListener("change", oyente));
  return amplio;
}
