/**
 * Filtro de texto de las búsquedas sobre Postgres.
 *
 * La búsqueda ignora mayúsculas y tildes pero distingue la ñ (año ≠ ano). Prisma
 * no puede expresar esa comparación, así que este módulo resuelve en SQL qué
 * filas coinciden y devuelve sus IDs; el resto de la consulta (filtros,
 * orden, paginación, conteo) sigue en Prisma con `{ id: { in: ids } }`.
 *
 * Cada término tiene que aparecer en algún campo (Y entre términos, O entre
 * campos). Los términos van siempre como parámetros, nunca concatenados en el
 * SQL, y con `%`, `_` y `\` escapados para que se busquen de forma literal.
 */
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { fold, searchTerms } from "../lib/text-search.js";

export type TextMatchKind = "knowledge" | "projects" | "tasks";

/** Escapa los comodines de `LIKE` (`\`, `%`, `_`) para buscarlos literalmente. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Patrón `LIKE` de un término: plegado como lo pliega `sin_tildes` y escapado. */
function likePattern(term: string): string {
  return `%${escapeLike(fold(term))}%`;
}

/** `sin_tildes(columna) LIKE patrón` con el carácter de escape explícito. */
function matches(column: Prisma.Sql, pattern: string): Prisma.Sql {
  return Prisma.sql`public.sin_tildes(${column}) LIKE ${pattern} ESCAPE '\\'`;
}

/** Condición que debe cumplir una fila para un término, según el tipo. */
function termCondition(kind: TextMatchKind, pattern: string): Prisma.Sql {
  switch (kind) {
    case "knowledge":
      return Prisma.sql`(${matches(Prisma.sql`e.title`, pattern)}
        OR ${matches(Prisma.sql`e.content`, pattern)}
        OR EXISTS (
          SELECT 1 FROM knowledge_entry_tags kt JOIN tags t ON t.id = kt.tag_id
          WHERE kt.knowledge_entry_id = e.id AND ${matches(Prisma.sql`t.name`, pattern)}
        ))`;
    case "projects":
      return Prisma.sql`(${matches(Prisma.sql`e.name`, pattern)}
        OR ${matches(Prisma.sql`e.description`, pattern)}
        OR EXISTS (
          SELECT 1 FROM project_technologies pt
          WHERE pt.project_id = e.id AND ${matches(Prisma.sql`pt.name`, pattern)}
        ))`;
    case "tasks":
      return Prisma.sql`(${matches(Prisma.sql`e.title`, pattern)}
        OR ${matches(Prisma.sql`e.description`, pattern)})`;
  }
}

const TABLES: Record<TextMatchKind, Prisma.Sql> = {
  knowledge: Prisma.sql`knowledge_entries`,
  projects: Prisma.sql`projects`,
  tasks: Prisma.sql`tasks`,
};

/** IDs de las filas del usuario en las que aparece cada uno de los términos. */
export async function matchingIds(
  kind: TextMatchKind,
  userId: bigint,
  terms: string[],
): Promise<bigint[]> {
  const conditions = terms.map((term) => termCondition(kind, likePattern(term)));
  const rows = await prisma.$queryRaw<{ id: bigint }[]>`
    SELECT e.id FROM ${TABLES[kind]} e
    WHERE e.user_id = ${userId} AND ${Prisma.join(conditions, " AND ")}`;
  return rows.map((row) => row.id);
}

/**
 * Filtro de Prisma para el texto `q`: `{ id: { in: [...] } }` con las filas que
 * coinciden, o `{}` si `q` no trae palabras (no se filtra por texto).
 */
export async function textFilter(
  kind: TextMatchKind,
  userId: bigint,
  q: string | undefined,
): Promise<{ id?: { in: bigint[] } }> {
  const terms = q ? searchTerms(q) : [];
  if (terms.length === 0) {
    return {};
  }
  return { id: { in: await matchingIds(kind, userId, terms) } };
}
