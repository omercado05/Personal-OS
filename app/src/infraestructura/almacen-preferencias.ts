/**
 * Almacén clave-valor sobre `@capacitor/preferences`: en Android guarda en las
 * SharedPreferences del sistema y en web usa `localStorage` (con el prefijo
 * `CapacitorStorage.`). Supabase guarda aquí la sesión para que sobreviva al cierre de la app.
 */
import { Preferences } from "@capacitor/preferences";

/** La forma que pide Supabase para `auth.storage` (la de `Storage`, pero asíncrona). */
export interface AlmacenClaveValor {
  getItem(clave: string): Promise<string | null>;
  setItem(clave: string, valor: string): Promise<void>;
  removeItem(clave: string): Promise<void>;
}

export const almacenPreferencias: AlmacenClaveValor = {
  async getItem(clave) {
    const { value } = await Preferences.get({ key: clave });
    return value;
  },
  async setItem(clave, valor) {
    await Preferences.set({ key: clave, value: valor });
  },
  async removeItem(clave) {
    await Preferences.remove({ key: clave });
  },
};
