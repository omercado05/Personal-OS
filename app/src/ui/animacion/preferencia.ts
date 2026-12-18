/**
 * Preferencia «Animaciones» (completas, suaves o mínimas) y su estado compartido.
 *
 * El estado vive a nivel de módulo para que todos los componentes animados lean el mismo
 * nivel sin pasar props. El almacén y la detección de reducción de movimiento se inyectan
 * con `configurarAnimaciones()` porque Capacitor (Preferences) llega en la Tarea 12 y porque
 * los tests necesitan controlarlos.
 */
import { computed, ref, type ComputedRef } from "vue";

export type NivelAnimacion = "completas" | "suaves" | "minimas";
export type Plataforma = "web" | "android";

export const NIVELES_ANIMACION: readonly NivelAnimacion[] = ["completas", "suaves", "minimas"];
export const CLAVE_ANIMACIONES = "animaciones";

/** Lo mínimo que se necesita de `@capacitor/preferences` (o de cualquier almacén clave-valor). */
export interface AlmacenPreferencias {
  leer(clave: string): Promise<string | null>;
  guardar(clave: string, valor: string): Promise<void>;
}

export interface EntornoAnimaciones {
  almacen: AlmacenPreferencias;
  plataforma: Plataforma;
  reduceMovimiento: () => boolean;
  /** Se suscribe a cambios de la preferencia del sistema; devuelve la función para soltarla. */
  alCambiarReduccion: (cb: (reduce: boolean) => void) => () => void;
}

const CONSULTA_REDUCCION = "(prefers-reduced-motion: reduce)";

function consultaReduccion(): MediaQueryList | null {
  // jsdom y algunos WebView viejos no traen matchMedia.
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(CONSULTA_REDUCCION);
}

/**
 * Almacén por defecto sobre `localStorage`, con el mismo prefijo que usa
 * `@capacitor/preferences` en web: así, cuando la Tarea 12 conecte Preferences, el valor ya
 * guardado se sigue leyendo.
 */
export const almacenLocal: AlmacenPreferencias = {
  async leer(clave) {
    try {
      return globalThis.localStorage?.getItem(`CapacitorStorage.${clave}`) ?? null;
    } catch {
      return null;
    }
  },
  async guardar(clave, valor) {
    try {
      globalThis.localStorage?.setItem(`CapacitorStorage.${clave}`, valor);
    } catch {
      // Modo privado o cuota llena: la elección vale para esta sesión aunque no se guarde.
    }
  },
};

/** Detecta Android a través del puente de Capacitor si ya está presente, sin importarlo. */
export function detectarPlataforma(): Plataforma {
  const capacitor = (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor;
  return capacitor?.getPlatform?.() === "android" ? "android" : "web";
}

function entornoPorDefecto(): EntornoAnimaciones {
  return {
    almacen: almacenLocal,
    plataforma: detectarPlataforma(),
    reduceMovimiento: () => consultaReduccion()?.matches ?? false,
    alCambiarReduccion: (cb) => {
      const consulta = consultaReduccion();
      if (!consulta) return () => {};
      const oyente = (e: MediaQueryListEvent) => cb(e.matches);
      consulta.addEventListener("change", oyente);
      return () => consulta.removeEventListener("change", oyente);
    },
  };
}

export function nivelPorDefecto(plataforma: Plataforma, reduceMovimiento: boolean): NivelAnimacion {
  if (reduceMovimiento) return "minimas";
  return plataforma === "android" ? "suaves" : "completas";
}

function esNivel(valor: unknown): valor is NivelAnimacion {
  return typeof valor === "string" && (NIVELES_ANIMACION as readonly string[]).includes(valor);
}

// --- Estado compartido -------------------------------------------------------------------

let entorno: EntornoAnimaciones = entornoPorDefecto();
let soltarReduccion: () => void = () => {};
/** Sube con cada `elegir` para que una carga lenta no pise una elección más reciente. */
let version = 0;
let carga: Promise<void> | null = null;

const elegido = ref<NivelAnimacion | null>(null);
const reduce = ref(false);
const plataforma = ref<Plataforma>("web");

/** Nivel efectivo: la reducción de movimiento del sistema siempre gana. */
const nivel = computed<NivelAnimacion>(() => {
  if (reduce.value) return "minimas";
  return elegido.value ?? nivelPorDefecto(plataforma.value, false);
});

function aplicarEntorno(nuevo: EntornoAnimaciones): void {
  soltarReduccion();
  entorno = nuevo;
  version += 1;
  carga = null;
  elegido.value = null;
  plataforma.value = nuevo.plataforma;
  reduce.value = nuevo.reduceMovimiento();
  soltarReduccion = nuevo.alCambiarReduccion((r) => {
    reduce.value = r;
  });
}

aplicarEntorno(entorno);

/**
 * Reemplaza las piezas del entorno (almacén, plataforma, detección de reducción) y reinicia
 * el estado. Lo que no se pase toma el valor por defecto. Pensado para el arranque (T5/T12)
 * y para los tests.
 */
export function configurarAnimaciones(parcial: Partial<EntornoAnimaciones>): void {
  aplicarEntorno({ ...entornoPorDefecto(), ...parcial });
}

/** Lee la preferencia guardada una sola vez; valores desconocidos se ignoran. */
export function cargarPreferenciaAnimaciones(): Promise<void> {
  if (!carga) {
    const inicio = version;
    const almacen = entorno.almacen;
    carga = almacen
      .leer(CLAVE_ANIMACIONES)
      .then((guardado) => {
        if (version === inicio && esNivel(guardado)) elegido.value = guardado;
      })
      .catch(() => {
        // Sin preferencia legible se queda el nivel por defecto.
      });
  }
  return carga;
}

export interface UsoAnimaciones {
  /** Nivel efectivo, de solo lectura. */
  nivel: ComputedRef<NivelAnimacion>;
  /** Lo que eligió el usuario (null si nunca eligió); sirve para marcar la opción en Ajustes. */
  elegido: Readonly<typeof elegido>;
  elegir(n: NivelAnimacion): Promise<void>;
}

export function useAnimaciones(): UsoAnimaciones {
  void cargarPreferenciaAnimaciones();
  return {
    nivel,
    elegido,
    async elegir(n) {
      version += 1;
      elegido.value = n;
      await entorno.almacen.guardar(CLAVE_ANIMACIONES, n);
    },
  };
}

/** Atajo para código fuera de componentes (helpers de GSAP). */
export function nivelActual(): NivelAnimacion {
  return nivel.value;
}
