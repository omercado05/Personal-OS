/**
 * Estado de la búsqueda global, sin plantilla: texto con espera (debounce), filtro por
 * tipo, paginación con «Cargar más» y protección contra respuestas desordenadas.
 *
 * Vive fuera del componente para probarlo con temporizadores falsos. La página llama a
 * `destruir()` al desmontar para que no quede una consulta programada.
 */
import { computed, ref, shallowRef, type ComputedRef, type Ref } from "vue";

import type { BusquedaPuerto, TipoBusqueda } from "../../aplicacion/puertos";
import type { ResultadoBusqueda } from "../../dominio/modelos";
import { consultaValida, ESPERA_BUSQUEDA_MS, RESULTADOS_POR_PAGINA } from "./filtros";

/**
 * - `inicial`: no se escribió nada.
 * - `corto`: hay texto, pero menos de 2 caracteres.
 * - `cargando`: primera página en camino.
 * - `listo` / `vacio`: la API respondió con o sin coincidencias.
 * - `error`: la primera página falló.
 */
export type EstadoBusqueda = "inicial" | "corto" | "cargando" | "listo" | "vacio" | "error";

export interface Buscador {
  texto: Readonly<Ref<string>>;
  tipo: Readonly<Ref<TipoBusqueda>>;
  estado: Readonly<Ref<EstadoBusqueda>>;
  resultados: Readonly<Ref<readonly ResultadoBusqueda[]>>;
  total: Readonly<Ref<number>>;
  hayMas: ComputedRef<boolean>;
  cargandoMas: Readonly<Ref<boolean>>;
  errorAlCargarMas: Readonly<Ref<boolean>>;
  escribir(texto: string): void;
  elegirTipo(tipo: TipoBusqueda): void;
  cargarMas(): Promise<void>;
  reintentar(): void;
  destruir(): void;
}

export interface OpcionesBuscador {
  espera?: number;
  porPagina?: number;
}

const clave = (r: ResultadoBusqueda) => `${r.kind}:${r.id}`;

export function crearBuscador(puerto: BusquedaPuerto, opciones: OpcionesBuscador = {}): Buscador {
  const espera = opciones.espera ?? ESPERA_BUSQUEDA_MS;
  const porPagina = opciones.porPagina ?? RESULTADOS_POR_PAGINA;

  const texto = ref("");
  const tipo = ref<TipoBusqueda>("all");
  const estado = ref<EstadoBusqueda>("inicial");
  const resultados = shallowRef<readonly ResultadoBusqueda[]>([]);
  const total = ref(0);
  const pagina = ref(0);
  const paginas = ref(0);
  const cargandoMas = ref(false);
  const errorAlCargarMas = ref(false);

  let temporizador: ReturnType<typeof setTimeout> | null = null;
  /** Sube con cada consulta nueva: la respuesta de una consulta anterior se descarta. */
  let version = 0;

  function cancelarEspera(): void {
    if (temporizador !== null) clearTimeout(temporizador);
    temporizador = null;
  }

  function limpiar(): void {
    version += 1;
    resultados.value = [];
    total.value = 0;
    pagina.value = 0;
    paginas.value = 0;
    cargandoMas.value = false;
    errorAlCargarMas.value = false;
  }

  async function buscar(): Promise<void> {
    cancelarEspera();
    limpiar();
    const mia = version;
    estado.value = "cargando";
    try {
      const { items, meta } = await puerto.buscar({
        q: texto.value.trim(),
        type: tipo.value,
        page: 1,
        pageSize: porPagina,
      });
      if (mia !== version) return;
      resultados.value = items;
      total.value = meta.total;
      pagina.value = meta.page;
      paginas.value = meta.totalPages;
      estado.value = items.length > 0 ? "listo" : "vacio";
    } catch {
      if (mia === version) estado.value = "error";
    }
  }

  function escribir(nuevo: string): void {
    texto.value = nuevo;
    cancelarEspera();
    if (!consultaValida(nuevo)) {
      limpiar();
      estado.value = nuevo.trim() ? "corto" : "inicial";
      return;
    }
    temporizador = setTimeout(() => void buscar(), espera);
  }

  function elegirTipo(nuevo: TipoBusqueda): void {
    if (nuevo === tipo.value) return;
    tipo.value = nuevo;
    // Tocar un chip es una decisión explícita: no hace falta esperar.
    if (consultaValida(texto.value)) void buscar();
  }

  async function cargarMas(): Promise<void> {
    if (cargandoMas.value || pagina.value >= paginas.value) return;
    const mia = version;
    cargandoMas.value = true;
    errorAlCargarMas.value = false;
    try {
      const { items, meta } = await puerto.buscar({
        q: texto.value.trim(),
        type: tipo.value,
        page: pagina.value + 1,
        pageSize: porPagina,
      });
      if (mia !== version) return;
      // Si algo se creó entre páginas, el desplazamiento repite el último resultado.
      const vistos = new Set(resultados.value.map(clave));
      resultados.value = [...resultados.value, ...items.filter((r) => !vistos.has(clave(r)))];
      total.value = meta.total;
      pagina.value = meta.page;
      paginas.value = meta.totalPages;
    } catch {
      if (mia === version) errorAlCargarMas.value = true;
    } finally {
      if (mia === version) cargandoMas.value = false;
    }
  }

  return {
    texto,
    tipo,
    estado,
    resultados,
    total,
    hayMas: computed(() => pagina.value < paginas.value),
    cargandoMas,
    errorAlCargarMas,
    escribir,
    elegirTipo,
    cargarMas,
    reintentar: () => {
      if (consultaValida(texto.value)) void buscar();
    },
    destruir: () => {
      cancelarEspera();
      version += 1;
    },
  };
}
