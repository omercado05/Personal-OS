#!/usr/bin/env node
// Prueba de humo de la API desplegada con una sesión real de Supabase.
//
//   node scripts/smoke-api.mjs
//
// Pide el correo y la contraseña (la contraseña no se muestra), inicia sesión
// en Supabase Auth y llama a los endpoints principales. Nunca imprime el token.
// Variables opcionales: API_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY.

import { createInterface } from "node:readline";

const API_URL = (process.env.API_URL ?? "https://personal-os-api-mu.vercel.app").replace(/\/$/, "");
const SUPABASE_URL = (process.env.SUPABASE_URL ?? "https://fqzmqlexdnjsaiowrtza.supabase.co").replace(/\/$/, "");
// Clave publicable: es pública (va dentro de la app) y no da acceso a los datos.
const CLAVE = process.env.SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_ZEk-__AixEKr1YRDMek2NQ_ag1TVQdZ";

function preguntar(texto, oculto = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (oculto) {
      rl._writeToOutput = (s) => {
        if (s.includes(texto)) rl.output.write(s);
      };
    }
    rl.question(texto, (r) => {
      rl.close();
      if (oculto) process.stdout.write("\n");
      resolve(r.trim());
    });
  });
}

const email = await preguntar("Correo: ");
const clave = await preguntar("Contraseña: ", true);

const login = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: CLAVE, "Content-Type": "application/json" },
  body: JSON.stringify({ email, password: clave }),
});
const sesion = await login.json();
if (!login.ok) {
  console.error(`✗ Inicio de sesión: ${login.status} ${sesion.error_description ?? sesion.msg ?? ""}`);
  process.exit(1);
}
console.log("✓ Inicio de sesión en Supabase");

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const pruebas = [
  ["/api/v1/health/ready", (d) => `base de datos: ${d.data.database}`],
  ["/api/v1/me", (d) => `usuario: ${d.data.email}`],
  ["/api/v1/projects", (d) => `proyectos: ${d.meta?.total ?? d.data.length}`],
  ["/api/v1/tasks", (d) => `tareas: ${d.meta?.total ?? d.data.length}`],
  ["/api/v1/knowledge", (d) => `notas: ${d.meta?.total ?? d.data.length}`],
  [`/api/v1/dashboard/metrics?tz=${encodeURIComponent(tz)}`, (d) => `anillos: ${Object.keys(d.data.anillos ?? {}).join(", ")}`],
  ["/api/v1/search?q=a", (d) => `resultados de búsqueda: ${d.meta?.total ?? d.data.length}`],
];

let fallos = 0;
for (const [ruta, resumen] of pruebas) {
  const r = await fetch(`${API_URL}${ruta}`, { headers: { Authorization: `Bearer ${sesion.access_token}` } });
  const cuerpo = await r.json().catch(() => ({}));
  if (r.ok) console.log(`✓ ${ruta.split("?")[0]} → ${resumen(cuerpo)}`);
  else {
    fallos++;
    console.log(`✗ ${ruta.split("?")[0]} → ${r.status} ${cuerpo.error?.message ?? ""}`);
  }
}
process.exit(fallos ? 1 : 0);
