/**
 * Genera el ícono adaptativo y el splash de Android desde `recursos/icono.svg`.
 *
 * `@capacitor/assets` solo reconoce archivos llamados `logo.*` o `icon.*` y resuelve
 * `--assetPath` relativo a la carpeta del proyecto, así que el SVG se copia como `logo.svg` a
 * una carpeta temporal dentro de `app/` que se borra al terminar. Fondo `--noche`, logo
 * en `--notas`.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import process from "node:process";

const NOCHE = "#070B1C";
const TEMPORAL = ".iconos-temporal";

// Se llama al bin con `node` directamente: en Windows el `.cmd` exigiría `shell: true`.
const require = createRequire(import.meta.url);
const bin = join(
  dirname(require.resolve("@capacitor/assets/package.json")),
  "bin",
  "capacitor-assets",
);

try {
  mkdirSync(TEMPORAL, { recursive: true });
  copyFileSync("recursos/icono.svg", join(TEMPORAL, "logo.svg"));
  const { status } = spawnSync(
    process.execPath,
    [
      bin,
      "generate",
      "--android",
      "--assetPath",
      TEMPORAL,
      "--iconBackgroundColor",
      NOCHE,
      "--iconBackgroundColorDark",
      NOCHE,
      "--splashBackgroundColor",
      NOCHE,
      "--splashBackgroundColorDark",
      NOCHE,
    ],
    { stdio: "inherit" },
  );
  process.exitCode = status ?? 1;
} finally {
  rmSync(TEMPORAL, { recursive: true, force: true });
}
