import { test } from "node:test";
import assert from "node:assert/strict";
import { parsearDump } from "./dump.mjs";
import {
  TABLAS_EN_ORDEN,
  filtrarPorUsuario,
  transformarUsuario,
  sqlReajusteSecuencia,
  sqlInsercion,
} from "./transformar.mjs";
import { DUMP_SINTETICO } from "./fixtura-dump.mjs";

const AUTH = "11111111-2222-3333-4444-555555555555";

test("TABLAS_EN_ORDEN respeta las dependencias", () => {
  assert.deepEqual(TABLAS_EN_ORDEN, [
    "users",
    "tags",
    "knowledge_entries",
    "knowledge_entry_tags",
    "projects",
    "project_technologies",
    "tasks",
  ]);
});

test("filtrarPorUsuario deja solo las filas del usuario y sus tags/tecnologías", () => {
  const { tablas, advertencias } = filtrarPorUsuario(parsearDump(DUMP_SINTETICO), 2);
  assert.deepEqual(advertencias, []);
  assert.deepEqual(tablas.users.map((u) => u.id), [2]);
  assert.deepEqual(tablas.knowledge_entries.map((e) => e.id), [11]);
  assert.deepEqual(tablas.knowledge_entry_tags, [{ knowledge_entry_id: 11, tag_id: 2 }]);
  assert.deepEqual(tablas.tags.map((t) => t.name), ["vue"]); // ni 'e2e' ni 'sin uso'
  assert.deepEqual(tablas.projects.map((p) => p.id), [21]);
  assert.deepEqual(
    tablas.project_technologies.map((pt) => pt.name),
    ["vue", "ionic"],
  );
  assert.deepEqual(tablas.tasks.map((t) => t.id), [31, 32]);
});

test("filtrarPorUsuario acepta el id como texto y falla si no existe", () => {
  assert.equal(filtrarPorUsuario(parsearDump(DUMP_SINTETICO), "2").tablas.users.length, 1);
  assert.throws(() => filtrarPorUsuario(parsearDump(DUMP_SINTETICO), 99), /No se encontró/);
});

test("transformarUsuario quita stack_user_id y pone auth_user_id", () => {
  const fila = { id: 2, stack_user_id: "stack-real", email: "yo@ejemplo.test", display_name: null };
  const resultado = transformarUsuario(fila, AUTH);
  assert.equal("stack_user_id" in resultado, false);
  assert.equal(resultado.auth_user_id, AUTH);
  assert.equal(resultado.email, "yo@ejemplo.test");
  assert.equal(fila.stack_user_id, "stack-real"); // no muta la original
});

test("sqlReajusteSecuencia usa pg_get_serial_sequence", () => {
  const sql = sqlReajusteSecuencia("tasks");
  assert.ok(sql.includes(`pg_get_serial_sequence('"tasks"', 'id')`));
  assert.ok(sql.includes(`MAX(id) FROM "tasks"`));
  assert.throws(() => sqlReajusteSecuencia("knowledge_entry_tags"));
});

test("sqlInsercion parametriza y castea los enums de tasks", () => {
  const tarea = parsearDump(DUMP_SINTETICO).get("tasks").filas.find((t) => t.id === 31);
  const { texto, valores } = sqlInsercion("tasks", tarea);
  assert.match(texto, /^INSERT INTO "tasks" \("id", "user_id"/);
  assert.ok(texto.includes(`$6::"TaskStatus"`));
  assert.ok(texto.includes(`$7::"TaskPriority"`));
  assert.ok(valores.includes("2026-12-17 05:00:00.000"));
  assert.ok(!texto.includes("2026")); // los valores nunca van en el texto SQL
});
