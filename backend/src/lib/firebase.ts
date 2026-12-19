/**
 * Envío de avisos por Firebase Cloud Messaging (API HTTP v1). Se usa `jose`, que ya está en
 * el proyecto, para firmar la petición del token de Google en lugar de sumar firebase-admin.
 */
import { importPKCS8, SignJWT } from "jose";
import { z } from "zod";

const ALCANCE = "https://www.googleapis.com/auth/firebase.messaging";
const URL_TOKEN = "https://oauth2.googleapis.com/token";
/** Tope por petición: la función de Vercel dispone de 15 s en total. */
const ESPERA_MS = 5_000;

const cuentaSchema = z.object({
  project_id: z.string().min(1),
  client_email: z.string().min(1),
  private_key: z.string().min(1),
});

export interface Aviso {
  titulo: string;
  texto: string;
  /** Ruta de la app que se abre al tocar el aviso. */
  ruta: string;
  /** Segundos durante los que el aviso sigue teniendo sentido. */
  vigenciaSegundos: number;
  /** Un aviso nuevo con la misma etiqueta reemplaza al anterior. */
  etiqueta: string;
}

/** `token-invalido`: el teléfono ya no existe para Firebase y hay que olvidarlo. */
export type ResultadoEnvio = "enviado" | "token-invalido" | "error";

export interface Mensajero {
  enviar(token: string, aviso: Aviso): Promise<ResultadoEnvio>;
}

interface ErrorFcm {
  error?: { details?: { errorCode?: string }[] };
}

/** Lanza si el JSON no es una cuenta de servicio; el mensaje nunca incluye su contenido. */
export function crearMensajeroFirebase(
  cuentaJson: string,
  fetchFn: typeof fetch = fetch,
): Mensajero {
  let datos: unknown;
  try {
    datos = JSON.parse(cuentaJson);
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT no es un JSON válido");
  }
  const resultado = cuentaSchema.safeParse(datos);
  if (!resultado.success) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT no es una clave de cuenta de servicio");
  }
  const cuenta = resultado.data;
  let acceso: { token: string; venceEn: number } | null = null;

  async function tokenAcceso(): Promise<string> {
    if (acceso && acceso.venceEn > Date.now()) return acceso.token;
    const clave = await importPKCS8(cuenta.private_key, "RS256");
    const firma = await new SignJWT({ scope: ALCANCE })
      .setProtectedHeader({ alg: "RS256", typ: "JWT" })
      .setIssuer(cuenta.client_email)
      .setAudience(URL_TOKEN)
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(clave);
    const respuesta = await fetchFn(URL_TOKEN, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: firma,
      }),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    if (!respuesta.ok)
      throw new Error(`Google rechazó la cuenta de servicio (${respuesta.status})`);
    const cuerpo = (await respuesta.json()) as { access_token: string; expires_in: number };
    // Un minuto de margen para no usar un token a punto de vencer.
    acceso = { token: cuerpo.access_token, venceEn: Date.now() + (cuerpo.expires_in - 60) * 1000 };
    return acceso.token;
  }

  return {
    async enviar(token, aviso) {
      const respuesta = await fetchFn(
        `https://fcm.googleapis.com/v1/projects/${cuenta.project_id}/messages:send`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${await tokenAcceso()}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: aviso.titulo, body: aviso.texto },
              data: { ruta: aviso.ruta },
              android: {
                priority: "HIGH",
                ttl: `${aviso.vigenciaSegundos}s`,
                notification: { channel_id: "recordatorios", tag: aviso.etiqueta },
              },
            },
          }),
          signal: AbortSignal.timeout(ESPERA_MS),
        },
      );
      if (respuesta.ok) return "enviado";
      const cuerpo = (await respuesta.json().catch(() => null)) as ErrorFcm | null;
      const codigo = cuerpo?.error?.details?.find((d) => d.errorCode)?.errorCode;
      return codigo === "UNREGISTERED" || codigo === "SENDER_ID_MISMATCH"
        ? "token-invalido"
        : "error";
    },
  };
}
