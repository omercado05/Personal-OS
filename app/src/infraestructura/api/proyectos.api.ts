import type { ProyectosPuerto } from "../../aplicacion/puertos";
import type { Proyecto } from "../../dominio/modelos";
import { construirQuery, type ClienteHttp } from "./cliente-http";

const RUTA = "/api/v1/projects";

export function crearProyectosApi(http: ClienteHttp): ProyectosPuerto {
  return {
    listar: (params) => http(`${RUTA}${construirQuery({ ...params })}`),
    obtener: (id) => http<Proyecto>(`${RUTA}/${encodeURIComponent(id)}`),
    crear: (entrada) => http<Proyecto>(RUTA, { method: "POST", body: JSON.stringify(entrada) }),
    actualizar: (id, entrada) =>
      http<Proyecto>(`${RUTA}/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(entrada),
      }),
    borrar: async (id) => {
      await http<null>(`${RUTA}/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  };
}
