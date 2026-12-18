#!/usr/bin/env node
// Migración única: dump MySQL (.sql.gz) -> Supabase Postgres.
// Uso: node migrar.mjs --dump <ruta.sql.gz> --usuario-origen <id> --auth-user-id <uuid> [--reemplazar] [--simular]
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { parsearDump } from "./dump.mjs";
import {
  TABLAS_EN_ORDEN,
  TABLAS_CON_SECUENCIA,
  filtrarPorUsuario,
  transformarUsuario,
  sqlReajusteSecuencia,
  sqlInsercion,
} from "./transformar.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function leerArgumentos(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      dump: { type: "string" },
      "usuario-origen": { type: "string" },
      "auth-user-id": { type: "string" },
      reemplazar: { type: "boolean", default: false },
      simular: { type: "boolean", default: false },
    },
    strict: true,
  });
  const faltan = ["dump", "usuario-origen", "auth-user-id"].filter((k) => !values[k]);
  if (faltan.length) throw new Error(`Faltan parámetros: ${faltan.map((f) => `--${f}`).join(", ")}`);
  if (!/^\d+$/.test(values["usuario-origen"])) throw new Error("--usuario-origen debe ser un id numérico");
  if (!UUID.test(values["auth-user-id"])) throw new Error("--auth-user-id debe ser un UUID");
  return values;
}

function prepararDatos(rutaDump, usuarioOrigen, authUserId) {
  const crudo = readFileSync(rutaDump);
  const texto = (rutaDump.endsWith(".gz") ? gunzipSync(crudo) : crudo).toString("utf8");
  const { tablas, advertencias } = filtrarPorUsuario(parsearDump(texto), usuarioOrigen);
  tablas.users = tablas.users.map((u) => transformarUsuario(u, authUserId));
  return { tablas, advertencias };
}

function imprimirConteos(esperados, insertados) {
  const ancho = Math.max(...TABLAS_EN_ORDEN.map((t) => t.length), "tabla".length);
  const cabecera = insertados ? "Supabase" : "";
  console.log(`${"tabla".padEnd(ancho)} | dump${insertados ? ` | ${cabecera}` : ""}`);
  console.log(`${"-".repeat(ancho)}-|-----${insertados ? "-|---------" : ""}`);
  for (const t of TABLAS_EN_ORDEN) {
    const fila = `${t.padEnd(ancho)} | ${String(esperados[t]).padStart(4)}`;
    console.log(insertados ? `${fila} | ${String(insertados[t]).padStart(8)}` : fila);
  }
}

async function migrar(opciones) {
  const { tablas, advertencias } = prepararDatos(
    opciones.dump,
    opciones["usuario-origen"],
    opciones["auth-user-id"],
  );
  for (const a of advertencias) console.warn(`Aviso: ${a}`);

  const esperados = Object.fromEntries(TABLAS_EN_ORDEN.map((t) => [t, tablas[t].length]));

  if (opciones.simular) {
    console.log("Simulación (no se conecta a la base de datos):\n");
    imprimirConteos(esperados);
    return 0;
  }

  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Define la variable de entorno DIRECT_URL (conexión directa de Supabase)");

  const { default: pg } = await import("pg");
  const cliente = new pg.Client({ connectionString: url });
  await cliente.connect();
  try {
    await cliente.query("BEGIN");
    if (opciones.reemplazar) {
      await cliente.query(
        "TRUNCATE users, tags, knowledge_entries, knowledge_entry_tags, projects, project_technologies, tasks RESTART IDENTITY CASCADE",
      );
    }
    for (const tabla of TABLAS_EN_ORDEN) {
      for (const fila of tablas[tabla]) {
        const { texto, valores } = sqlInsercion(tabla, fila);
        await cliente.query(texto, valores);
      }
    }
    for (const tabla of TABLAS_CON_SECUENCIA) {
      await cliente.query(sqlReajusteSecuencia(tabla));
    }

    // Conteo de lo que quedó en la base para las filas migradas.
    const insertados = {};
    const idUsuario = tablas.users[0].id;
    const contar = async (sql, params = []) => Number((await cliente.query(sql, params)).rows[0].n);
    insertados.users = await contar('SELECT COUNT(*) AS n FROM "users" WHERE id = $1', [idUsuario]);
    insertados.tags = await contar('SELECT COUNT(*) AS n FROM "tags" WHERE id = ANY($1::bigint[])', [
      tablas.tags.map((t) => String(t.id)),
    ]);
    for (const t of ["knowledge_entries", "projects", "tasks"]) {
      insertados[t] = await contar(`SELECT COUNT(*) AS n FROM "${t}" WHERE user_id = $1`, [idUsuario]);
    }
    insertados.knowledge_entry_tags = await contar(
      'SELECT COUNT(*) AS n FROM "knowledge_entry_tags" kt JOIN "knowledge_entries" k ON k.id = kt.knowledge_entry_id WHERE k.user_id = $1',
      [idUsuario],
    );
    insertados.project_technologies = await contar(
      'SELECT COUNT(*) AS n FROM "project_technologies" pt JOIN "projects" p ON p.id = pt.project_id WHERE p.user_id = $1',
      [idUsuario],
    );

    imprimirConteos(esperados, insertados);
    const difieren = TABLAS_EN_ORDEN.filter((t) => esperados[t] !== insertados[t]);
    if (difieren.length) {
      await cliente.query("ROLLBACK");
      console.error(`\nLos conteos no coinciden en: ${difieren.join(", ")}. Se hizo ROLLBACK.`);
      return 1;
    }
    await cliente.query("COMMIT");
    console.log("\nMigración completada (COMMIT).");
    return 0;
  } catch (error) {
    await cliente.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await cliente.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = await migrar(leerArgumentos(process.argv.slice(2)));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    console.error("No se guardó ningún cambio.");
    process.exitCode = 1;
  }
}
