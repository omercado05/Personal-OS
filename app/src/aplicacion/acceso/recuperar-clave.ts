/**
 * Caso de uso «¿Olvidaste tu clave?»: correo → código de 6 dígitos → clave nueva.
 *
 * Es una clase sin Vue para poder probarla sola; la página la envuelve en `reactive()` y
 * sus cambios de estado se ven en pantalla. Al desmontar hay que llamar a `destruir()`
 * para parar la cuenta atrás del reenvío.
 */
import type { AuthPuerto } from "../puertos";
import { codigoDeError, MENSAJES_ERROR_AUTH } from "./errores";

export type PasoRecuperacion = "correo" | "codigo" | "clave" | "listo";

/** Segundos de espera entre envíos del código (Supabase también limita la frecuencia). */
export const ESPERA_REENVIO = 60;
export const LARGO_MINIMO_CLAVE = 8;

export const MENSAJES_RECUPERACION = {
  correoVacio: "Escribe tu correo.",
  correoInvalido: "Revisa el correo: parece incompleto.",
  codigoFormato: "El código tiene 6 dígitos. Revisa el correo y escríbelo completo.",
  clavesDistintas: "Las claves no coinciden.",
  claveCorta: `Usa al menos ${LARGO_MINIMO_CLAVE} caracteres.`,
  codigoReenviado: "Te enviamos un código nuevo.",
} as const;

/** Errores que no son culpa del código: ahí se dice lo que pasó de verdad. */
const ERRORES_DEL_ENTORNO = new Set(["SIN_CONEXION", "DEMASIADOS_INTENTOS"]);

export class FlujoRecuperacion {
  paso: PasoRecuperacion = "correo";
  email = "";
  error: string | null = null;
  /** Mensaje informativo (no de error), p. ej. tras reenviar el código. */
  aviso: string | null = null;
  /** Segundos que faltan para poder pedir otro código. */
  reenviarEn = 0;
  /** Hay una llamada en curso: la UI deshabilita los botones. */
  ocupado = false;

  private temporizador: ReturnType<typeof setInterval> | null = null;
  private readonly auth: AuthPuerto;

  constructor(auth: AuthPuerto) {
    this.auth = auth;
  }

  async enviar(email: string): Promise<void> {
    const limpio = email.trim();
    if (!limpio) return this.fallar(MENSAJES_RECUPERACION.correoVacio);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpio)) {
      return this.fallar(MENSAJES_RECUPERACION.correoInvalido);
    }
    await this.llamar(async () => {
      await this.auth.enviarCodigoRecuperacion(limpio);
      this.email = limpio;
      this.paso = "codigo";
      this.iniciarEspera();
    });
  }

  async verificar(codigo: string): Promise<void> {
    // Se toleran espacios porque al copiar del correo a veces vienen «123 456».
    const limpio = codigo.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(limpio)) return this.fallar(MENSAJES_RECUPERACION.codigoFormato);
    await this.llamar(
      async () => {
        await this.auth.verificarCodigo(this.email, limpio);
        this.paso = "clave";
      },
      (error) => {
        const codigoError = codigoDeError(error);
        // Foco de revisión 2: cualquier otro fallo se presenta como código inválido o
        // vencido, y se sigue en este paso con «Reenviar código» a mano.
        return ERRORES_DEL_ENTORNO.has(codigoError)
          ? MENSAJES_ERROR_AUTH[codigoError]
          : MENSAJES_ERROR_AUTH.CODIGO_INVALIDO;
      },
    );
  }

  async guardar(clave: string, repetir: string): Promise<void> {
    if (clave !== repetir) return this.fallar(MENSAJES_RECUPERACION.clavesDistintas);
    if (clave.length < LARGO_MINIMO_CLAVE) return this.fallar(MENSAJES_RECUPERACION.claveCorta);
    await this.llamar(
      async () => {
        await this.auth.cambiarClave(clave);
        this.paso = "listo";
        this.detenerEspera();
      },
      (error) => {
        const codigoError = codigoDeError(error);
        if (codigoError === "SIN_SESION") {
          // La sesión que abrió el código ya no sirve: hay que pedir otro, sin esperar.
          this.paso = "codigo";
          this.detenerEspera();
        }
        return MENSAJES_ERROR_AUTH[codigoError];
      },
    );
  }

  /** Pide otro código. Devuelve `false` si todavía no se puede (o no corresponde). */
  async reenviar(): Promise<boolean> {
    if (this.paso !== "codigo" || this.reenviarEn > 0 || this.ocupado) return false;
    let enviado = false;
    await this.llamar(async () => {
      await this.auth.enviarCodigoRecuperacion(this.email);
      this.iniciarEspera();
      this.aviso = MENSAJES_RECUPERACION.codigoReenviado;
      enviado = true;
    });
    return enviado;
  }

  /** Para la cuenta atrás; llamar al desmontar la pantalla. */
  destruir(): void {
    this.detenerEspera();
  }

  private fallar(mensaje: string): void {
    this.error = mensaje;
    this.aviso = null;
  }

  private async llamar(
    accion: () => Promise<void>,
    mensaje: (error: unknown) => string = (error) => MENSAJES_ERROR_AUTH[codigoDeError(error)],
  ): Promise<void> {
    this.ocupado = true;
    this.error = null;
    this.aviso = null;
    try {
      await accion();
    } catch (error) {
      this.error = mensaje(error);
    } finally {
      this.ocupado = false;
    }
  }

  private iniciarEspera(): void {
    this.detenerEspera();
    this.reenviarEn = ESPERA_REENVIO;
    this.temporizador = setInterval(() => {
      this.reenviarEn = Math.max(0, this.reenviarEn - 1);
      if (this.reenviarEn === 0) this.detenerEspera();
    }, 1000);
  }

  private detenerEspera(): void {
    if (this.temporizador !== null) clearInterval(this.temporizador);
    this.temporizador = null;
    this.reenviarEn = 0;
  }
}
