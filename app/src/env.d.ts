/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  /** «si» si la compilación incluye `google-services.json` (lo pone vite.config.ts). */
  readonly VITE_CON_AVISOS?: "si" | "no";
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
