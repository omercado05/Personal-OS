import { describe, expect, it } from "vitest";

import { mensajeDeErrorTareas } from "./mensajes";

describe("mensajeDeErrorTareas", () => {
  it("sin conexión pide revisar internet", () => {
    expect(mensajeDeErrorTareas({ status: 0, code: "SIN_CONEXION" }, "cargar")).toBe(
      "Sin conexión. Revisa tu internet y vuelve a intentarlo.",
    );
  });

  it("un 404 dice que la tarea ya no existe", () => {
    expect(mensajeDeErrorTareas({ status: 404, code: "NOT_FOUND" }, "cargar")).toBe(
      "Esta tarea ya no existe. Puede que la hayas borrado.",
    );
  });

  it("un 400 muestra el mensaje de validación de la API", () => {
    expect(
      mensajeDeErrorTareas(
        { status: 400, code: "VALIDATION_ERROR", message: "El título es obligatorio" },
        "guardar",
      ),
    ).toBe("El título es obligatorio");
  });

  it("cualquier otro error usa el mensaje de la acción", () => {
    expect(mensajeDeErrorTareas(new Error("boom"), "cargar")).toBe(
      "No se pudieron cargar las tareas.",
    );
    expect(mensajeDeErrorTareas(new Error("boom"), "guardar")).toBe(
      "No se pudo guardar la tarea. Inténtalo de nuevo.",
    );
    expect(mensajeDeErrorTareas(null, "borrar")).toBe(
      "No se pudo borrar la tarea. Inténtalo de nuevo.",
    );
    expect(mensajeDeErrorTareas(undefined, "alternar")).toBe(
      "No se pudo actualizar la tarea. Inténtalo de nuevo.",
    );
  });
});
