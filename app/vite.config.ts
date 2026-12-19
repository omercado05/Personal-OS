import { existsSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue()],
  define: {
    // Los avisos necesitan el archivo de Firebase, que no se sube al repositorio.
    "import.meta.env.VITE_CON_AVISOS": JSON.stringify(
      existsSync(new URL("./android/app/google-services.json", import.meta.url)) ? "si" : "no",
    ),
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
