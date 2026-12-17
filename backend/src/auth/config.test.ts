import { describe, expect, it } from "vitest";

import { resolveAuthConfig } from "./config.js";

type SupabaseEnv = Parameters<typeof resolveAuthConfig>[0];

function supabase(overrides: Partial<SupabaseEnv> = {}): SupabaseEnv {
  return {
    url: undefined,
    jwksUrl: undefined,
    issuer: undefined,
    audience: undefined,
    ...overrides,
  };
}

describe("resolveAuthConfig", () => {
  it("devuelve null si no hay nada configurado", () => {
    expect(resolveAuthConfig(supabase())).toBeNull();
  });

  it("deriva jwks, issuer y audience de SUPABASE_URL", () => {
    expect(resolveAuthConfig(supabase({ url: "https://abc.supabase.co" }))).toEqual({
      jwksUrl: "https://abc.supabase.co/auth/v1/.well-known/jwks.json",
      issuer: "https://abc.supabase.co/auth/v1",
      audience: "authenticated",
    });
  });

  it("quita la barra final de SUPABASE_URL", () => {
    expect(resolveAuthConfig(supabase({ url: "https://abc.supabase.co/" }))?.issuer).toBe(
      "https://abc.supabase.co/auth/v1",
    );
  });

  it("prioriza las variables explícitas", () => {
    expect(
      resolveAuthConfig(
        supabase({
          url: "https://abc.supabase.co",
          jwksUrl: "https://claves.example.com/jwks.json",
          issuer: "https://otro.example.com/auth/v1",
          audience: "otra",
        }),
      ),
    ).toEqual({
      jwksUrl: "https://claves.example.com/jwks.json",
      issuer: "https://otro.example.com/auth/v1",
      audience: "otra",
    });
  });

  it("funciona solo con las tres variables explícitas", () => {
    expect(
      resolveAuthConfig(
        supabase({
          jwksUrl: "https://claves.example.com/jwks.json",
          issuer: "https://otro.example.com/auth/v1",
          audience: "authenticated",
        }),
      ),
    ).not.toBeNull();
  });

  it("lanza si la configuración está incompleta", () => {
    expect(() => resolveAuthConfig(supabase({ issuer: "https://x.example.com" }))).toThrow(
      /SUPABASE_URL/,
    );
  });
});
