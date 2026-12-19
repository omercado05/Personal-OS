/**
 * Sensor de huella (Android). Solo acepta biometría «fuerte», que en el teléfono es la
 * huella, y no ofrece el PIN como alternativa. En web no hay lector: devuelve `undefined`.
 */
import { AndroidBiometryStrength, BiometricAuth } from "@aparajita/capacitor-biometric-auth";
import { Capacitor } from "@capacitor/core";

import type { HuellaPuerto } from "../aplicacion/puertos";

export const huellaCapacitor: HuellaPuerto = {
  async disponible() {
    try {
      return (await BiometricAuth.checkBiometry()).strongBiometryIsAvailable;
    } catch {
      return false;
    }
  },
  async pedir() {
    try {
      await BiometricAuth.authenticate({
        reason: "Usa tu huella para entrar",
        androidTitle: "Personal OS",
        androidSubtitle: "Toca el sensor de huella",
        cancelTitle: "Cancelar",
        allowDeviceCredential: false,
        androidConfirmationRequired: false,
        androidBiometryStrength: AndroidBiometryStrength.strong,
      });
      return true;
    } catch {
      // Cancelar, fallar o bloquear el sensor es lo mismo para la app: no se entra.
      return false;
    }
  },
};

export function huellaNativa(): HuellaPuerto | undefined {
  return Capacitor.isNativePlatform() ? huellaCapacitor : undefined;
}
