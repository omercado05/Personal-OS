/**
 * Reglas del formulario de proyectos: lo que el usuario escribe (todo texto) y lo que la API
 * espera (`EntradaProyecto`). Son funciones puras para probarlas sin montar la pantalla.
 */
import type { ProjectStatus } from "../../dominio/constantes";
import type { Proyecto } from "../../dominio/modelos";
import type { EntradaProyecto } from "../puertos";

/** Estado del formulario tal como lo editan los campos (las tecnologías van separadas por comas). */
export interface FormularioProyecto {
  name: string;
  description: string;
  status: ProjectStatus;
  url: string;
  repositoryUrl: string;
  technologies: string;
}

export type CampoProyecto = "name" | "url" | "repositoryUrl";

export const MENSAJE_URL = "Introduce una URL válida (https://…)";
export const MENSAJE_NOMBRE = "Escribe un nombre para el proyecto.";
export const MENSAJE_NOMBRE_LARGO = "El nombre no puede pasar de 255 caracteres.";

/** Mismo tope que `createProjectSchema` del backend. */
const LARGO_MAX_NOMBRE = 255;

/**
 * Porta `parseCommaList` del frontend viejo. Además pasa a minúsculas y quita repetidos:
 * el backend guarda las tecnologías como etiquetas únicas, así «Vue» y «vue» son la misma.
 */
export function parsearTecnologias(texto: string): string[] {
  const vistas = new Set<string>();
  for (const parte of texto.split(",")) {
    const limpia = parte.trim().toLowerCase();
    if (limpia) vistas.add(limpia);
  }
  return [...vistas];
}

/**
 * Solo http(s): `new URL("nota")` falla, pero `new URL("javascript:…")` no, y esos enlaces se
 * abren desde el detalle; mejor no aceptarlos aunque la API los dejara pasar.
 */
function esUrlValida(texto: string): boolean {
  try {
    const url = new URL(texto);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname !== "";
  } catch {
    return false;
  }
}

/** Errores por campo; un objeto vacío significa que se puede guardar. */
export function validarProyecto(
  entrada: Partial<Pick<FormularioProyecto, CampoProyecto>>,
): Partial<Record<CampoProyecto, string>> {
  const errores: Partial<Record<CampoProyecto, string>> = {};
  const nombre = (entrada.name ?? "").trim();
  if (!nombre) errores.name = MENSAJE_NOMBRE;
  else if (nombre.length > LARGO_MAX_NOMBRE) errores.name = MENSAJE_NOMBRE_LARGO;

  for (const campo of ["url", "repositoryUrl"] as const) {
    const valor = (entrada[campo] ?? "").trim();
    if (valor && !esUrlValida(valor)) errores[campo] = MENSAJE_URL;
  }
  return errores;
}

function textoONull(texto: string): string | null {
  const limpio = texto.trim();
  return limpio === "" ? null : limpio;
}

export function aEntradaProyecto(formulario: FormularioProyecto): EntradaProyecto {
  return {
    name: formulario.name.trim(),
    description: textoONull(formulario.description),
    status: formulario.status,
    url: textoONull(formulario.url),
    repositoryUrl: textoONull(formulario.repositoryUrl),
    technologies: parsearTecnologias(formulario.technologies),
  };
}

/** Valores iniciales: vacío (estado «idea», como la app vieja) o los del proyecto a editar. */
export function desdeProyecto(proyecto?: Proyecto): FormularioProyecto {
  return {
    name: proyecto?.name ?? "",
    description: proyecto?.description ?? "",
    status: proyecto?.status ?? "idea",
    url: proyecto?.url ?? "",
    repositoryUrl: proyecto?.repositoryUrl ?? "",
    technologies: (proyecto?.technologies ?? []).join(", "),
  };
}
