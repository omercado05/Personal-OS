import { test } from "node:test";
import assert from "node:assert/strict";
import { parsearDump, parsearValores } from "./dump.mjs";
import { DUMP_SINTETICO } from "./fixtura-dump.mjs";

test("parsearValores: comillas escapadas, saltos, NULL, números y varias tuplas", () => {
  const filas = parsearValores(
    String.raw`(1,'it\'s \"ok\"','a\nb\r\tc\\d',NULL,-3.5,'x''y'),(2,'\0\Z','',NULL,0,'z');`,
  );
  assert.equal(filas.length, 2);
  assert.deepEqual(filas[0], [1, `it's "ok"`, "a\nb\r\tc\\d", null, -3.5, "x'y"]);
  assert.deepEqual(filas[1], [2, "\0\x1a", "", null, 0, "z"]);
});

test("parsearValores: comas y paréntesis dentro de strings", () => {
  assert.deepEqual(parsearValores("(1,'a,(b)),c')"), [[1, "a,(b)),c"]]);
});

test("parsearValores: emoji, ñ y tildes intactos", () => {
  assert.deepEqual(parsearValores("(1,'Ñandú camión 🚀 ü')"), [[1, "Ñandú camión 🚀 ü"]]);
});

test("parsearDump: columnas tomadas del CREATE TABLE (orden del dump)", () => {
  const tablas = parsearDump(DUMP_SINTETICO);
  assert.deepEqual(tablas.get("users").columnas, [
    "id",
    "email",
    "stack_user_id",
    "display_name",
    "created_at",
    "updated_at",
  ]);
  const real = tablas.get("users").filas[1];
  assert.equal(real.email, "yo@ejemplo.test");
  assert.equal(real.stack_user_id, "stack-real");
  assert.equal(real.display_name, "Íñigo Peña 🚀");
});

test("parsearDump: strings con escapes en filas", () => {
  const entrada = parsearDump(DUMP_SINTETICO).get("knowledge_entries").filas[1];
  assert.equal(entrada.title, `L'apunte "citado"`);
  assert.equal(entrada.content, "línea 1\nlínea 2\tcon tab \\ barra");
});

test("parsearDump: la fecha sale idéntica, sin desplazamiento horario", () => {
  const tarea = parsearDump(DUMP_SINTETICO).get("tasks").filas.find((t) => t.id === 31);
  assert.equal(tarea.due_at, "2026-12-17 05:00:00.000");
  assert.equal(tarea.completed_at, "2026-12-17 06:30:00.500");
});

test("parsearDump: INSERT con lista de columnas explícita", () => {
  const texto = [
    "CREATE TABLE `t` (",
    "  `a` int,",
    "  `b` int",
    ") ENGINE=InnoDB;",
    "INSERT INTO `t` (`b`, `a`) VALUES (2,1);",
  ].join("\n");
  assert.deepEqual(parsearDump(texto).get("t").filas, [{ a: 1, b: 2 }]);
});
