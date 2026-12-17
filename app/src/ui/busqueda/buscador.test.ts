import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BusquedaPuerto, Lista, ParamsBusqueda } from "../../aplicacion/puertos";
import type { ResultadoBusqueda } from "../../dominio/modelos";
import { crearBuscador } from "./buscador";

function resultado(id: string): ResultadoBusqueda {
  return {
    kind: "task",
    id,
    title: `Tarea ${id}`,
    snippet: "",
    tags: [],
    updatedAt: "2026-12-01T10:00:00Z",
    createdAt: "2026-12-01T10:00:00Z",
  };
}

function lista(
  ids: string[],
  page = 1,
  totalPages = 1,
  total = ids.length,
): Lista<ResultadoBusqueda> {
  return { items: ids.map(resultado), meta: { page, pageSize: 2, total, totalPages } };
}

function puertoCon(responder: (p: ParamsBusqueda) => Promise<Lista<ResultadoBusqueda>>) {
  const buscar = vi.fn(responder);
  const puerto: BusquedaPuerto = { buscar };
  return { puerto, buscar };
}

/** Promesa que el test resuelve a mano, para simular respuestas que llegan desordenadas. */
function diferida<T>() {
  let resolver!: (v: T) => void;
  const promesa = new Promise<T>((r) => (resolver = r));
  return { promesa, resolver };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("crearBuscador", () => {
  it("espera 300 ms desde la última tecla y consulta una sola vez con el texto final", async () => {
    const { puerto, buscar } = puertoCon(async () => lista(["1"]));
    const b = crearBuscador(puerto);

    b.escribir("ca");
    await vi.advanceTimersByTimeAsync(200);
    b.escribir("caf");
    await vi.advanceTimersByTimeAsync(299);
    expect(buscar).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(buscar).toHaveBeenCalledWith({ q: "caf", type: "all", page: 1, pageSize: 20 });
    expect(b.estado.value).toBe("listo");
    expect(b.resultados.value.map((r) => r.id)).toEqual(["1"]);
  });

  it("con menos de 2 caracteres no consulta y lo indica; vacío vuelve al inicio", async () => {
    const { puerto, buscar } = puertoCon(async () => lista(["1"]));
    const b = crearBuscador(puerto);

    b.escribir(" a ");
    await vi.advanceTimersByTimeAsync(500);
    expect(buscar).not.toHaveBeenCalled();
    expect(b.estado.value).toBe("corto");

    b.escribir("");
    expect(b.estado.value).toBe("inicial");
  });

  it("al borrar hasta 1 letra limpia los resultados anteriores", async () => {
    const { puerto } = puertoCon(async () => lista(["1"]));
    const b = crearBuscador(puerto);
    b.escribir("café");
    await vi.advanceTimersByTimeAsync(300);
    expect(b.resultados.value).toHaveLength(1);

    b.escribir("c");
    expect(b.resultados.value).toEqual([]);
    expect(b.estado.value).toBe("corto");
  });

  it("cambiar de filtro consulta enseguida con el tipo elegido", async () => {
    const { puerto, buscar } = puertoCon(async () => lista(["1"]));
    const b = crearBuscador(puerto);
    b.escribir("café");
    await vi.advanceTimersByTimeAsync(300);

    b.elegirTipo("knowledge");
    await vi.advanceTimersByTimeAsync(0);
    expect(buscar).toHaveBeenLastCalledWith({
      q: "café",
      type: "knowledge",
      page: 1,
      pageSize: 20,
    });
    expect(b.tipo.value).toBe("knowledge");
  });

  it("cambiar de filtro sin texto suficiente solo lo recuerda", async () => {
    const { puerto, buscar } = puertoCon(async () => lista([]));
    const b = crearBuscador(puerto);
    b.elegirTipo("projects");
    await vi.advanceTimersByTimeAsync(500);
    expect(buscar).not.toHaveBeenCalled();
    expect(b.tipo.value).toBe("projects");
  });

  it("una respuesta vieja que llega tarde no pisa la de la búsqueda nueva", async () => {
    const vieja = diferida<Lista<ResultadoBusqueda>>();
    const nueva = diferida<Lista<ResultadoBusqueda>>();
    const { puerto } = puertoCon((p) => (p.q === "ca" ? vieja.promesa : nueva.promesa));
    const b = crearBuscador(puerto);

    b.escribir("ca");
    await vi.advanceTimersByTimeAsync(300);
    b.escribir("casa");
    await vi.advanceTimersByTimeAsync(300);

    nueva.resolver(lista(["nueva"]));
    await vi.advanceTimersByTimeAsync(0);
    vieja.resolver(lista(["vieja"]));
    await vi.advanceTimersByTimeAsync(0);

    expect(b.resultados.value.map((r) => r.id)).toEqual(["nueva"]);
  });

  it("«Cargar más» pide la página siguiente y la suma sin repetir resultados", async () => {
    const { puerto, buscar } = puertoCon(async (p) =>
      p.page === 1 ? lista(["1", "2"], 1, 2, 3) : lista(["2", "3"], 2, 2, 3),
    );
    const b = crearBuscador(puerto);
    b.escribir("café");
    await vi.advanceTimersByTimeAsync(300);
    expect(b.hayMas.value).toBe(true);
    expect(b.total.value).toBe(3);

    await b.cargarMas();
    expect(buscar).toHaveBeenLastCalledWith({ q: "café", type: "all", page: 2, pageSize: 20 });
    expect(b.resultados.value.map((r) => r.id)).toEqual(["1", "2", "3"]);
    expect(b.hayMas.value).toBe(false);
  });

  it("si «Cargar más» falla conserva lo que ya había y deja reintentar", async () => {
    let fallar = true;
    const { puerto } = puertoCon(async (p) => {
      if (p.page === 2 && fallar) throw new Error("sin red");
      return p.page === 1 ? lista(["1"], 1, 2, 2) : lista(["2"], 2, 2, 2);
    });
    const b = crearBuscador(puerto);
    b.escribir("café");
    await vi.advanceTimersByTimeAsync(300);

    await b.cargarMas();
    expect(b.errorAlCargarMas.value).toBe(true);
    expect(b.resultados.value.map((r) => r.id)).toEqual(["1"]);

    fallar = false;
    await b.cargarMas();
    expect(b.errorAlCargarMas.value).toBe(false);
    expect(b.resultados.value.map((r) => r.id)).toEqual(["1", "2"]);
  });

  it("sin coincidencias queda «vacio»; con error queda «error» y se puede reintentar", async () => {
    let fallar = true;
    const { puerto } = puertoCon(async () => {
      if (fallar) throw new Error("sin red");
      return lista([]);
    });
    const b = crearBuscador(puerto);
    b.escribir("zzz");
    await vi.advanceTimersByTimeAsync(300);
    expect(b.estado.value).toBe("error");

    fallar = false;
    b.reintentar();
    await vi.advanceTimersByTimeAsync(0);
    expect(b.estado.value).toBe("vacio");
  });

  it("tras destruir no consulta lo que quedó pendiente", async () => {
    const { puerto, buscar } = puertoCon(async () => lista(["1"]));
    const b = crearBuscador(puerto);
    b.escribir("café");
    b.destruir();
    await vi.advanceTimersByTimeAsync(500);
    expect(buscar).not.toHaveBeenCalled();
  });
});
