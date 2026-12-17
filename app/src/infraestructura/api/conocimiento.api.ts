import type { ConocimientoPuerto } from "../../aplicacion/puertos";
import type { Etiqueta, NotaConocimiento } from "../../dominio/modelos";
import { construirQuery, type ClienteHttp } from "./cliente-http";

const RUTA = "/api/v1/knowledge";

export function crearConocimientoApi(http: ClienteHttp): ConocimientoPuerto {
  return {
    listar: (params) => http(`${RUTA}${construirQuery({ ...params })}`),
    obtener: (id) => http<NotaConocimiento>(`${RUTA}/${encodeURIComponent(id)}`),
    crear: (entrada) =>
      http<NotaConocimiento>(RUTA, { method: "POST", body: JSON.stringify(entrada) }),
    actualizar: (id, entrada) =>
      http<NotaConocimiento>(`${RUTA}/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(entrada),
      }),
    borrar: async (id) => {
      await http<null>(`${RUTA}/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
    etiquetas: () => http<Etiqueta[]>("/api/v1/tags"),
  };
}
