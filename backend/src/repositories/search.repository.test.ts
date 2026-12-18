import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface FakeRow {
  id: bigint;
  updatedAt: Date;
  createdAt: Date;
}

interface FindManyArgs {
  where?: { createdAt?: { gte?: Date }; id?: { in: bigint[] }; userId?: bigint };
  skip?: number;
  take?: number;
}

const knowledgeRows: FakeRow[] = [];
const projectRows: FakeRow[] = [];
const taskRows: FakeRow[] = [];

/** Simula `findMany` ordenado por updatedAt desc, id desc, con skip/take y `createdAt.gte`. */
function fakeFindMany(rows: FakeRow[]) {
  return vi.fn(async ({ where, skip = 0, take }: FindManyArgs) => {
    const from = where?.createdAt?.gte;
    const sorted = rows
      .filter((row) => !from || row.createdAt >= from)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime() || Number(b.id - a.id));
    return sorted.slice(skip, take === undefined ? undefined : skip + take);
  });
}

const prismaMock = {
  knowledgeEntry: {
    findMany: fakeFindMany(knowledgeRows),
    count: vi.fn(async () => knowledgeRows.length),
    groupBy: vi.fn(async () => []),
  },
  project: {
    findMany: fakeFindMany(projectRows),
    count: vi.fn(async () => projectRows.length),
    groupBy: vi.fn(async () => []),
  },
  tag: { count: vi.fn(async () => 0) },
  task: {
    findMany: fakeFindMany(taskRows),
    count: vi.fn(async () => taskRows.length),
  },
};

vi.mock("../lib/prisma.js", () => ({ prisma: prismaMock }));

/** El filtro de texto (SQL) se prueba en text-match.test.ts; aquí se simula. */
const textFilterMock = vi.fn(async (kind: string, _userId: bigint, _q: string | undefined) => ({
  id: { in: [kind === "knowledge" ? 11n : kind === "projects" ? 22n : 33n] },
}));
vi.mock("./text-match.js", () => ({ textFilter: textFilterMock }));

const { createSearchRepository } = await import("./search.repository.js");

function knowledge(id: number, day: number) {
  const date = new Date(Date.UTC(2026, 0, day));
  return {
    id: BigInt(id),
    title: `K${id}`,
    content: "",
    category: "NOTE",
    tags: [],
    updatedAt: date,
    createdAt: date,
  };
}

function project(id: number, day: number) {
  const date = new Date(Date.UTC(2026, 0, day));
  return {
    id: BigInt(id),
    name: `P${id}`,
    description: "",
    status: "ACTIVE",
    url: null,
    technologies: [],
    updatedAt: date,
    createdAt: date,
  };
}

function task(id: number, day: number, extra: Record<string, unknown> = {}) {
  const date = new Date(Date.UTC(2026, 0, day));
  return {
    id: BigInt(id),
    title: `T${id}`,
    description: null,
    status: "PENDING",
    dueAt: null,
    updatedAt: date,
    createdAt: date,
    ...extra,
  };
}

describe("searchRepository.search con type 'tasks'", () => {
  beforeEach(() => {
    knowledgeRows.length = 0;
    projectRows.length = 0;
    taskRows.length = 0;
    vi.clearAllMocks();
  });

  it("filtra por usuario y por el texto solo en tareas", async () => {
    taskRows.push(task(1, 5));

    await createSearchRepository().search({
      userId: 7n,
      q: "pagar luz",
      type: "tasks",
      page: 1,
      pageSize: 10,
    });

    const args = prismaMock.task.findMany.mock.calls[0]?.[0] as FindManyArgs;
    expect(args.where?.userId).toBe(7n);
    expect(args.where?.id).toEqual({ in: [33n] });
    expect(textFilterMock).toHaveBeenCalledTimes(1);
    expect(textFilterMock).toHaveBeenCalledWith("tasks", 7n, "pagar luz");
    expect(prismaMock.knowledgeEntry.findMany).not.toHaveBeenCalled();
    expect(prismaMock.project.findMany).not.toHaveBeenCalled();
  });

  it("tarea sin descripción ni fecha límite: snippet vacío y dueAt indefinido", async () => {
    taskRows.push(task(1, 5));

    const result = await createSearchRepository().search({
      userId: 1n,
      q: "t",
      type: "tasks",
      page: 1,
      pageSize: 10,
    });

    expect(result.items[0]).toMatchObject({ kind: "task", title: "T1", snippet: "", tags: [] });
    expect(result.items[0]?.dueAt).toBeUndefined();
  });

  it("incluye estado y fecha límite", async () => {
    const dueAt = new Date("2026-02-01T10:00:00.000Z");
    taskRows.push(task(1, 5, { status: "COMPLETED", dueAt, description: "Pagar la luz hoy" }));

    const result = await createSearchRepository().search({
      userId: 1n,
      q: "luz",
      type: "tasks",
      page: 1,
      pageSize: 10,
    });

    expect(result.items[0]).toMatchObject({ status: "COMPLETED", dueAt });
    expect(result.items[0]?.snippet).toContain("luz");
  });
});

describe("searchRepository.search con type 'all' y tres fuentes", () => {
  beforeEach(() => {
    knowledgeRows.length = 0;
    projectRows.length = 0;
    taskRows.length = 0;
    // Fechas intercaladas: K(6,1) P(5,2) T(4,3) K(3) P(2) T(1) -> por día desc.
    knowledgeRows.push(knowledge(1, 6), knowledge(2, 3));
    projectRows.push(project(1, 5), project(2, 2));
    taskRows.push(task(1, 4), task(2, 1));
  });

  it("pagina los tres tipos sin repetir ni perder resultados", async () => {
    const pages = [];
    for (const page of [1, 2, 3, 4]) {
      const result = await createSearchRepository().search({
        userId: 1n,
        q: "",
        type: "all",
        page,
        pageSize: 2,
      });
      pages.push({ titles: result.items.map((i) => i.title), total: result.total });
    }

    expect(pages.map((p) => p.titles)).toEqual([["K1", "P1"], ["T1", "K2"], ["P2", "T2"], []]);
    expect(pages.every((p) => p.total === 6)).toBe(true);
  });
});

describe("searchRepository.search con type 'all'", () => {
  beforeEach(() => {
    knowledgeRows.length = 0;
    projectRows.length = 0;
    taskRows.length = 0;
    // Conocimiento más reciente (días 20-23) y proyectos más antiguos (días 10-13).
    knowledgeRows.push(...[1, 2, 3, 4].map((id) => knowledge(id, 19 + id)));
    projectRows.push(...[1, 2, 3, 4].map((id) => project(id, 9 + id)));
  });

  async function titlesOfPage(page: number, pageSize: number) {
    const result = await createSearchRepository().search({
      userId: 1n,
      q: "",
      type: "all",
      page,
      pageSize,
    });
    return { titles: result.items.map((item) => item.title), total: result.total };
  }

  it("pagina sobre la lista combinada sin perder ni repetir resultados", async () => {
    const pages = await Promise.all([1, 2, 3, 4].map((page) => titlesOfPage(page, 3)));

    expect(pages.map((p) => p.titles)).toEqual([
      ["K4", "K3", "K2"],
      ["K1", "P4", "P3"],
      ["P2", "P1"],
      [],
    ]);
    expect(pages.every((p) => p.total === 8)).toBe(true);
  });

  it("intercala por fecha de actualización entre ambos tipos", async () => {
    projectRows.length = 0;
    projectRows.push(project(10, 22), project(11, 21));

    const { titles } = await titlesOfPage(2, 2);

    // Orden global (empate por id desc): K4(23) P10(22) K3(22) P11(21) K2(21) K1(20).
    expect(titles).toEqual(["K3", "P11"]);
  });
});

describe("searchRepository.metrics: actividad mensual", () => {
  const serverTimeZone = process.env.TZ;

  beforeEach(() => {
    // El servidor corre en UTC (como en Vercel); el cliente está en Bogotá (UTC-5).
    process.env.TZ = "UTC";
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-15T12:00:00.000Z"));
    knowledgeRows.length = 0;
    projectRows.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
    process.env.TZ = serverTimeZone;
  });

  function createdAt(iso: string) {
    const date = new Date(iso);
    return { id: 1n, updatedAt: date, createdAt: date };
  }

  it("agrupa por mes en la zona horaria del cliente", async () => {
    // 1 nov 03:00Z = 31 oct 22:00 en Bogotá → octubre.
    knowledgeRows.push(createdAt("2026-11-01T03:00:00.000Z"));
    // 1 oct 03:00Z = 30 sep 22:00 en Bogotá → fuera de la ventana de 2 meses.
    projectRows.push(createdAt("2026-10-01T03:00:00.000Z"));

    const { activity } = await createSearchRepository().metrics(1n, 2, "America/Bogota");

    expect(activity).toEqual([
      { month: "2026-10", knowledge: 1, projects: 0 },
      { month: "2026-11", knowledge: 0, projects: 0 },
    ]);
  });

  it("sin zona horaria válida mantiene la hora del servidor", async () => {
    knowledgeRows.push(createdAt("2026-11-01T03:00:00.000Z"));

    const { activity } = await createSearchRepository().metrics(1n, 2, "Nope/Nowhere");

    expect(activity).toEqual([
      { month: "2026-10", knowledge: 0, projects: 0 },
      { month: "2026-11", knowledge: 1, projects: 0 },
    ]);
  });
});

describe("searchRepository.metrics: anillos", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 18 dic 03:00Z = 17 dic 22:00 en Bogotá.
    vi.setSystemTime(new Date("2026-12-18T03:00:00.000Z"));
    knowledgeRows.length = 0;
    projectRows.length = 0;
    taskRows.length = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
    prismaMock.task.count.mockImplementation(async () => taskRows.length);
  });

  interface CountWhere {
    userId?: bigint;
    status?: string;
    dueAt?: { gte?: Date; lte?: Date; lt?: Date };
    completedAt?: { gte?: Date; lte?: Date };
    project?: { status?: string };
  }

  it("incluye anillos calculados en la zona del cliente", async () => {
    // Inicio del 17 dic en Bogotá = 17 dic 05:00Z.
    const inicioHoy = new Date("2026-12-17T05:00:00.000Z");
    prismaMock.task.count.mockImplementation(async (args?: { where?: CountWhere }) => {
      const where = args?.where ?? {};
      if (where.project?.status === "in_progress") {
        return where.status === "COMPLETED" ? 3 : 4;
      }
      if (where.status === "COMPLETED" && where.completedAt) {
        return where.completedAt.gte?.getTime() === inicioHoy.getTime() ? 1 : 99;
      }
      if (where.status === "PENDING" && where.dueAt?.gte) {
        return where.dueAt.gte.getTime() === inicioHoy.getTime() ? 2 : 99;
      }
      if (where.status === "PENDING" && where.dueAt?.lt) {
        return where.dueAt.lt.getTime() === inicioHoy.getTime() ? 1 : 99;
      }
      return 0;
    });
    // Nota editada hoy (hora local) y otra creada hace 2 días.
    knowledgeRows.push({
      id: 1n,
      createdAt: new Date("2026-12-15T15:00:00.000Z"),
      updatedAt: new Date("2026-12-17T20:00:00.000Z"),
    });

    const metrics = await createSearchRepository().metrics(7n, 6, "America/Bogota");

    expect(metrics.anillos.tareas).toEqual({ valor: 0.25, completadas: 1, total: 4 });
    expect(metrics.anillos.proyectos).toEqual({ valor: 0.75, completadas: 3, total: 4 });
    expect(metrics.anillos.conocimiento).toEqual({ dias: 2, valor: 2 / 7 });
    const knowledgeCall = prismaMock.knowledgeEntry.findMany.mock.calls.find(
      (call) => (call[0] as { where?: { updatedAt?: unknown } }).where?.updatedAt,
    )?.[0] as { where: { userId: bigint; updatedAt: { gte: Date } } };
    expect(knowledgeCall.where.userId).toBe(7n);
    // Ventana: inicio del día local menos 6 días (11 dic 00:00 en Bogotá).
    expect(knowledgeCall.where.updatedAt.gte).toEqual(new Date("2026-12-11T05:00:00.000Z"));
    const countCalls = prismaMock.task.count.mock.calls as unknown as [{ where: CountWhere }][];
    for (const [args] of countCalls) {
      expect(args.where.userId).toBe(7n);
    }
  });
});

describe("searchRepository.search con varias palabras", () => {
  beforeEach(() => {
    knowledgeRows.length = 0;
    projectRows.length = 0;
    prismaMock.knowledgeEntry.findMany.mockClear();
    prismaMock.project.findMany.mockClear();
  });

  function search(q: string, type: "all" | "knowledge" | "projects" = "all") {
    return createSearchRepository().search({ userId: 1n, q, type, page: 1, pageSize: 10 });
  }

  it("aplica el filtro de texto de cada tipo a findMany y count", async () => {
    await search("docker backup");

    const knowledgeWhere = prismaMock.knowledgeEntry.findMany.mock.calls[0]![0].where;
    const projectWhere = prismaMock.project.findMany.mock.calls[0]![0].where;
    expect(knowledgeWhere).toEqual({ userId: 1n, id: { in: [11n] } });
    expect(projectWhere).toEqual({ userId: 1n, id: { in: [22n] } });
    expect(prismaMock.knowledgeEntry.count).toHaveBeenCalledWith({ where: knowledgeWhere });
    expect(prismaMock.project.count).toHaveBeenCalledWith({ where: projectWhere });
  });

  it("no consulta el texto de los tipos que no se buscan", async () => {
    textFilterMock.mockClear();
    await search("docker", "projects");
    expect(textFilterMock).toHaveBeenCalledTimes(1);
    expect(textFilterMock).toHaveBeenCalledWith("projects", 1n, "docker");
  });

  it("el snippet encuentra la palabra sin distinguir mayúsculas ni tildes", async () => {
    const row = knowledge(1, 1);
    row.content = `${"x".repeat(200)} Café ${"y".repeat(200)}`;
    knowledgeRows.push(row);

    const { items } = await search("cafe", "knowledge");

    const snippet = items[0]?.snippet ?? "";
    expect(snippet.startsWith("… ")).toBe(true);
    expect(snippet.endsWith(" …")).toBe(true);
    // La ventana está centrada en "Café": como mucho 60 caracteres antes.
    const before = snippet.slice(2, snippet.indexOf("Café"));
    expect(snippet).toContain("Café");
    expect(before.length).toBeLessThanOrEqual(60);
  });

  it("el snippet distingue la ñ de la n", async () => {
    const row = knowledge(1, 1);
    row.content = `${"x".repeat(200)} el ano viejo ${"y".repeat(200)} el año nuevo ${"z".repeat(200)}`;
    knowledgeRows.push(row);

    const { items } = await search("AÑO", "knowledge");

    const snippet = items[0]?.snippet ?? "";
    expect(snippet).toContain("año nuevo");
    expect(snippet).not.toContain("ano viejo");
  });

  it("el snippet usa el inicio del texto si ninguna palabra aparece", async () => {
    const row = knowledge(1, 1);
    row.content = "y".repeat(200);
    knowledgeRows.push(row);

    const { items } = await search("zzz", "knowledge");

    expect(items[0]?.snippet).toBe(`${"y".repeat(160)}…`);
  });
});
