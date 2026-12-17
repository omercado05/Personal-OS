import type { BusquedaPuerto } from "../../aplicacion/puertos";
import { construirQuery, type ClienteHttp } from "./cliente-http";

export function crearBusquedaApi(http: ClienteHttp): BusquedaPuerto {
  return {
    buscar: ({ q, type, page, pageSize }) =>
      http(`/api/v1/search${construirQuery({ q, type, page, pageSize })}`),
  };
}
