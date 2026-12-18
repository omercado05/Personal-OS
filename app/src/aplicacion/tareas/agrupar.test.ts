import { describe, expect, it } from "vitest";

import type { Tarea } from "../../dominio/modelos";
import { agruparPorVencimiento } from "./agrupar";

/** Fecha local → ISO, como la guardaría la API (instante UTC). */
function local(anio: number, mes: number, dia: number, hora = 0, minuto = 0): string {
  return new Date(anio, mes - 1, dia, hora, minuto).toISOString();
}

function tarea(id: string, dueAt: string | null, status: Tarea["status"] = "PENDING"): Tarea {
  return {
    id,
    title: `Tarea ${id}`,
    description: null,
    status,
    priority: "MEDIUM",
    dueAt,
    completedAt: status === "COMPLETED" ? dueAt : null,
    project: null,
    createdAt: local(2026, 12, 1),
    updatedAt: local(2026, 12, 1),
  };
}

const AHORA = new Date(2026, 11, 17, 12, 0);

describe("agruparPorVencimiento", () => {
  it("una pendiente que vence hoy a las 23:30 locales cae en «Hoy», no en «Próximas»", () => {
    const grupos = agruparPorVencimiento([tarea("1", local(2026, 12, 17, 23, 30))], AHORA);
    expect(grupos).toEqual([
      { clave: "today", etiqueta: "Hoy", items: [expect.objectContaining({ id: "1" })] },
    ]);
  });

  it("una pendiente del día anterior cae en «Vencidas»", () => {
    const grupos = agruparPorVencimiento([tarea("2", local(2026, 12, 16, 18))], AHORA);
    expect(grupos.map((g) => g.etiqueta)).toEqual(["Vencidas"]);
  });

  it("una completada del pasado cae en «Anteriores»", () => {
    const grupos = agruparPorVencimiento([tarea("3", local(2026, 12, 10, 9), "COMPLETED")], AHORA);
    expect(grupos.map((g) => g.etiqueta)).toEqual(["Anteriores"]);
  });

  it("ordena los grupos y omite los vacíos", () => {
    const grupos = agruparPorVencimiento(
      [
        tarea("sin", null),
        tarea("manana", local(2026, 12, 18, 0, 0)),
        tarea("vencida", local(2026, 12, 1)),
        tarea("hoy-temprano", local(2026, 12, 17, 0, 0)),
      ],
      AHORA,
    );
    expect(grupos.map((g) => [g.clave, g.etiqueta, g.items.map((t) => t.id)])).toEqual([
      ["overdue", "Vencidas", ["vencida"]],
      ["today", "Hoy", ["hoy-temprano"]],
      ["upcoming", "Próximas", ["manana"]],
      ["none", "Sin fecha", ["sin"]],
    ]);
  });

  it("sin tareas devuelve una lista vacía", () => {
    expect(agruparPorVencimiento([], AHORA)).toEqual([]);
  });
});
