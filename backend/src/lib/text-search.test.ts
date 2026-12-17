import { describe, expect, it } from "vitest";
import { FOLD_CASES } from "./fold-cases.js";
import { fold, searchTerms } from "./text-search.js";

describe("searchTerms", () => {
  it("separa por espacios y descarta los vacíos", () => {
    expect(searchTerms("  docker   backup ")).toEqual(["docker", "backup"]);
  });

  it("deduplica sin distinguir mayúsculas y conserva la primera grafía", () => {
    expect(searchTerms("Docker docker DOCKER")).toEqual(["Docker"]);
  });

  it("devuelve una lista vacía si solo hay espacios", () => {
    expect(searchTerms("   ")).toEqual([]);
  });

  it("limita a 8 términos", () => {
    const terms = searchTerms("a b c d e f g h i j");
    expect(terms).toHaveLength(8);
    expect(terms[0]).toBe("a");
    expect(terms[7]).toBe("h");
  });
});

describe("fold", () => {
  it.each(FOLD_CASES)("fold(%s) = %s", (entrada, esperado) => {
    expect(fold(entrada)).toBe(esperado);
  });
});
