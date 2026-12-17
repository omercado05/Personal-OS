/**
 * Reglas del formulario de notas. Copian los límites de `backend/src/schemas/knowledge.schema.ts`
 * para avisar antes de mandar algo que la API va a rechazar con un 400.
 */
import type { KnowledgeCategory } from "../../dominio/constantes";
import type { EntradaConocimiento } from "../puertos";

export const LARGO_MAXIMO_TITULO = 255;
export const MAXIMO_ETIQUETAS = 20;
export const LARGO_MAXIMO_ETIQUETA = 100;

/** Lo que escribe la persona en el formulario, tal cual. */
export interface FormularioNota {
  titulo: string;
  categoria: KnowledgeCategory;
  contenido: string;
  /** Etiquetas separadas por coma. */
  etiquetas: string;
}

export type ErroresNota = Partial<Record<"titulo" | "etiquetas", string>>;

/**
 * Porta `parseCommaList`. Además pasa a minúsculas y quita repetidos, que es como las guarda
 * el backend: así «Docker, docker» no cuenta dos veces contra el límite de 20.
 */
export function parsearEtiquetas(texto: string): string[] {
  const vistas = new Set<string>();
  for (const parte of texto.split(",")) {
    const etiqueta = parte.trim().toLowerCase();
    if (etiqueta) vistas.add(etiqueta);
  }
  return [...vistas];
}

export function validarNota(entrada: Pick<FormularioNota, "titulo" | "etiquetas">): ErroresNota {
  const errores: ErroresNota = {};
  const titulo = entrada.titulo.trim();
  if (!titulo) errores.titulo = "El título es obligatorio.";
  else if (titulo.length > LARGO_MAXIMO_TITULO) {
    errores.titulo = `El título no puede pasar de ${LARGO_MAXIMO_TITULO} caracteres.`;
  }

  const etiquetas = parsearEtiquetas(entrada.etiquetas);
  if (etiquetas.length > MAXIMO_ETIQUETAS) {
    errores.etiquetas = `Puedes poner como mucho ${MAXIMO_ETIQUETAS} etiquetas.`;
  } else if (etiquetas.some((e) => e.length > LARGO_MAXIMO_ETIQUETA)) {
    errores.etiquetas = `Cada etiqueta puede tener como mucho ${LARGO_MAXIMO_ETIQUETA} caracteres.`;
  }
  return errores;
}

/** Cuerpo de crear/actualizar. El contenido va tal cual: los saltos de línea importan. */
export function entradaDeFormulario(formulario: FormularioNota): EntradaConocimiento {
  return {
    title: formulario.titulo.trim(),
    category: formulario.categoria,
    content: formulario.contenido,
    tags: parsearEtiquetas(formulario.etiquetas),
  };
}
