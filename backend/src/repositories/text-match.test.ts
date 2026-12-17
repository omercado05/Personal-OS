import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Prisma } from "../generated/prisma/client.js";

const queryRaw = vi.fn(async (..._args: unknown[]) => [{ id: 3n }, { id: 9n }]);
vi.mock("../lib/prisma.js", () => ({ prisma: { $queryRaw: queryRaw } }));

const { escapeLike, matchingIds, textFilter } = await import("./text-match.js");

/** Aplana una plantilla con fragmentos `Prisma.Sql` anidados en texto + valores. */
function flatten(): { text: string; values: unknown[] } {
  const [strings, ...params] = queryRaw.mock.calls.at(-1) as [TemplateStringsArray, ...unknown[]];
  let text = "";
  const values: unknown[] = [];
  strings.forEach((part, index) => {
    text += part;
    if (index < params.length) {
      const param = params[index] as Prisma.Sql | unknown;
      if (param && typeof param === "object" && "strings" in (param as object)) {
        const sqlParam = param as Prisma.Sql;
        text += sqlParam.text;
        values.push(...sqlParam.values);
      } else {
        text += "?";
        values.push(param);
      }
    }
  });
  return { text, values };
}

beforeEach(() => {
  queryRaw.mockClear();
});

describe("escapeLike", () => {
  it("escapa la barra invertida, el porcentaje y el guion bajo", () => {
    expect(escapeLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
  });

  it("deja igual un texto sin comodines", () => {
    expect(escapeLike("año")).toBe("año");
  });
});

describe("matchingIds", () => {
  it("pliega cada término (sin tildes, con ñ) y lo pasa como parámetro", async () => {
    const ids = await matchingIds("knowledge", 1n, ["Café", "AÑO"]);

    expect(ids).toEqual([3n, 9n]);
    const { text, values } = flatten();
    expect(values).toContain(1n);
    expect(values).toContain("%cafe%");
    expect(values).toContain("%año%");
    expect(text).toContain("sin_tildes");
    expect(text).toContain("ESCAPE");
    // Ningún texto del usuario forma parte del SQL.
    expect(text).not.toMatch(/caf|año/i);
  });

  it("busca los comodines de forma literal", async () => {
    await matchingIds("tasks", 1n, ["50%"]);
    expect(flatten().values).toContain("%50\\%%");
  });

  it("incluye las etiquetas en knowledge y las tecnologías en projects", async () => {
    await matchingIds("knowledge", 1n, ["linux"]);
    expect(flatten().text).toContain("knowledge_entry_tags");

    await matchingIds("projects", 1n, ["vue"]);
    expect(flatten().text).toContain("project_technologies");
  });

  it("exige todos los términos (Y entre términos)", async () => {
    await matchingIds("tasks", 1n, ["pagar", "luz"]);
    expect(flatten().text).toMatch(/\)\s+AND\s+\(/);
  });
});

describe("textFilter", () => {
  it("devuelve {} sin consultar si q no trae palabras", async () => {
    await expect(textFilter("tasks", 1n, undefined)).resolves.toEqual({});
    await expect(textFilter("tasks", 1n, "   ")).resolves.toEqual({});
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it("devuelve el filtro por IDs de las filas que coinciden", async () => {
    await expect(textFilter("projects", 1n, "api")).resolves.toEqual({ id: { in: [3n, 9n] } });
  });
});
