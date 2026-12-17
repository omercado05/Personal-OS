// Filtrado por usuario y adaptación de filas al esquema de Postgres.

export const TABLAS_EN_ORDEN = [
  "users",
  "tags",
  "knowledge_entries",
  "knowledge_entry_tags",
  "projects",
  "project_technologies",
  "tasks",
];

export const TABLAS_CON_SECUENCIA = ["users", "tags", "knowledge_entries", "projects", "tasks"];

// Casts necesarios al insertar en Postgres (enums de Prisma).
export const CASTS = {
  tasks: { status: '"TaskStatus"', priority: '"TaskPriority"' },
};

const idIgual = (a, b) => String(a) === String(b);

function filasDe(tablas, nombre) {
  const tabla = tablas.get(nombre);
  if (!tabla) throw new Error(`El dump no contiene la tabla ${nombre}`);
  return tabla.filas;
}

/**
 * Deja solo las filas del usuario de origen y sus dependencias.
 * @returns {{ tablas: Record<string, object[]>, advertencias: string[] }}
 */
export function filtrarPorUsuario(tablas, usuarioOrigenId) {
  const advertencias = [];
  const users = filasDe(tablas, "users").filter((u) => idIgual(u.id, usuarioOrigenId));
  if (users.length !== 1) {
    throw new Error(`No se encontró el usuario ${usuarioOrigenId} en el dump`);
  }

  const delUsuario = (fila) => idIgual(fila.user_id, usuarioOrigenId);
  const knowledgeEntries = filasDe(tablas, "knowledge_entries").filter(delUsuario);
  const projects = filasDe(tablas, "projects").filter(delUsuario);

  const idsEntradas = new Set(knowledgeEntries.map((e) => String(e.id)));
  const idsProyectos = new Set(projects.map((p) => String(p.id)));

  const knowledgeEntryTags = filasDe(tablas, "knowledge_entry_tags").filter((kt) =>
    idsEntradas.has(String(kt.knowledge_entry_id)),
  );
  const idsTags = new Set(knowledgeEntryTags.map((kt) => String(kt.tag_id)));
  const tags = filasDe(tablas, "tags").filter((t) => idsTags.has(String(t.id)));
  if (tags.length !== idsTags.size) {
    throw new Error("Hay knowledge_entry_tags que apuntan a tags inexistentes en el dump");
  }

  const projectTechnologies = filasDe(tablas, "project_technologies").filter((pt) =>
    idsProyectos.has(String(pt.project_id)),
  );

  const tasks = filasDe(tablas, "tasks")
    .filter(delUsuario)
    .map((t) => {
      if (t.project_id !== null && !idsProyectos.has(String(t.project_id))) {
        advertencias.push(
          `La tarea ${t.id} apunta al proyecto ${t.project_id}, que no es del usuario: se migra sin proyecto`,
        );
        return { ...t, project_id: null };
      }
      return t;
    });

  return {
    tablas: {
      users,
      tags,
      knowledge_entries: knowledgeEntries,
      knowledge_entry_tags: knowledgeEntryTags,
      projects,
      project_technologies: projectTechnologies,
      tasks,
    },
    advertencias,
  };
}

/** Quita stack_user_id y pone auth_user_id (UUID de Supabase Auth). */
export function transformarUsuario(fila, authUserId) {
  const { stack_user_id: _descartado, ...resto } = fila;
  return { ...resto, auth_user_id: authUserId };
}

/** SQL para dejar la secuencia del id en MAX(id) tras insertar con IDs explícitos. */
export function sqlReajusteSecuencia(tabla) {
  if (!TABLAS_CON_SECUENCIA.includes(tabla)) {
    throw new Error(`La tabla ${tabla} no tiene secuencia de id`);
  }
  return `SELECT setval(pg_get_serial_sequence('"${tabla}"', 'id'), COALESCE((SELECT MAX(id) FROM "${tabla}"), 1), (SELECT MAX(id) IS NOT NULL FROM "${tabla}"))`;
}

/** Construye un INSERT parametrizado para una fila. */
export function sqlInsercion(tabla, fila) {
  const columnas = Object.keys(fila);
  const casts = CASTS[tabla] ?? {};
  const marcadores = columnas.map((c, i) => (casts[c] ? `$${i + 1}::${casts[c]}` : `$${i + 1}`));
  const texto = `INSERT INTO "${tabla}" (${columnas.map((c) => `"${c}"`).join(", ")}) VALUES (${marcadores.join(", ")})`;
  return { texto, valores: columnas.map((c) => fila[c]) };
}
