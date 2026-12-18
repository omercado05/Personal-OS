import type { DashboardPuerto } from "../../aplicacion/puertos";
import type { MetricasDashboard, ResumenDashboard } from "../../dominio/modelos";
import { zonaHoraria } from "../zona-horaria";
import { construirQuery, type ClienteHttp } from "./cliente-http";

export function crearDashboardApi(
  http: ClienteHttp,
  tz: () => string | undefined = zonaHoraria,
): DashboardPuerto {
  return {
    resumen: () => http<ResumenDashboard>("/api/v1/dashboard"),
    // `tz` decide «hoy» para las tareas y los anillos (spec 7.5).
    metricas: () =>
      http<MetricasDashboard>(`/api/v1/dashboard/metrics${construirQuery({ tz: tz() })}`),
  };
}
