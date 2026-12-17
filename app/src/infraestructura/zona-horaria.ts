/**
 * Zona horaria IANA del dispositivo (p. ej. "America/Santiago"). La API la usa para decidir
 * qué es «hoy» y a qué día pertenece cada tarea; sin ella cae en la zona del servidor (UTC en
 * Vercel) y una tarea de las 23:30 locales podría aparecer en el día siguiente.
 */
export function zonaHoraria(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}
