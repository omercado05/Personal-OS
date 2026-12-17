import type { ParamsTareas, TareasPuerto } from "../../aplicacion/puertos";
import type { DiaTareas, Tarea } from "../../dominio/modelos";
import { zonaHoraria } from "../zona-horaria";
import { construirQuery, type ClienteHttp } from "./cliente-http";

const RUTA = "/api/v1/tasks";

/**
 * Convierte los filtros a query. Los booleanos solo viajan cuando son `true`: el backend
 * usa `z.coerce.boolean()` y leería `"false"` como verdadero. `tz` va siempre.
 */
function query(params: ParamsTareas, tz: () => string | undefined): string {
  return construirQuery({
    q: params.q,
    status: params.status,
    priority: params.priority,
    projectId: params.projectId,
    from: params.from,
    to: params.to,
    overdue: params.overdue ? "true" : undefined,
    dueToday: params.dueToday ? "true" : undefined,
    groupByDay: params.groupByDay ? "true" : undefined,
    tz: params.tz ?? tz(),
    page: params.page,
    pageSize: params.pageSize,
  });
}

export function crearTareasApi(
  http: ClienteHttp,
  tz: () => string | undefined = zonaHoraria,
): TareasPuerto {
  return {
    listar: (params) => http(`${RUTA}${query(params, tz)}`),
    dias: (params) => http<DiaTareas[]>(`${RUTA}${query({ ...params, groupByDay: true }, tz)}`),
    obtener: (id) => http<Tarea>(`${RUTA}/${encodeURIComponent(id)}`),
    crear: (entrada) => http<Tarea>(RUTA, { method: "POST", body: JSON.stringify(entrada) }),
    actualizar: (id, entrada) =>
      http<Tarea>(`${RUTA}/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(entrada),
      }),
    alternar: (id) => http<Tarea>(`${RUTA}/${encodeURIComponent(id)}/toggle`, { method: "PATCH" }),
    borrar: async (id) => {
      await http<null>(`${RUTA}/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  };
}
