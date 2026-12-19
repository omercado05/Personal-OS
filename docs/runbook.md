# Runbook de operación — Personal OS

Guía práctica para operar la aplicación en **Vercel** y **Supabase**: comprobar que funciona,
hacer copias, mantener Supabase despierto, rotar claves y regenerar el APK.

Nada de esto necesita contenedores ni un equipo encendido en casa. Nunca escribas claves,
contraseñas ni cadenas de conexión reales en archivos del repositorio: viven en los paneles de
Vercel y Supabase, en tu gestor de contraseñas y, para desarrollo, en `.env` / `app/.env.local`
(ignorados por Git).

---

## 1. Piezas y dónde se gestionan

| Pieza                | Dónde                                                              | Datos                                                                            |
| -------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| API                  | Vercel, proyecto `personal-os-api` (equipo `omercado05s-projects`) | Raíz `backend/`, región `iad1`, https://personal-os-api-mu.vercel.app            |
| Web                  | Vercel, proyecto `personal-os` (mismo equipo)                      | Raíz `app/`, https://personal-os-kappa-orpin.vercel.app (pendiente de desplegar) |
| Base de datos y Auth | Supabase, proyecto `personal-os`                                   | Ref `fqzmqlexdnjsaiowrtza`, región `us-east-1`                                   |
| APK                  | GitHub Actions, workflow `APK` (manual)                            | Artefacto `personal-os-apk`                                                      |

Despliegue: Vercel construye y publica cada push a `main` en los dos proyectos. Las ramas y los
PR generan despliegues de vista previa.

---

## 2. Operación en Vercel

### API (`personal-os-api`)

- Una sola función serverless, `backend/api/index.mjs`, sirve toda la API. `vercel.json`
  reescribe cualquier ruta hacia ella; el build ejecuta `pnpm build` (que también corre
  `prisma generate`).
- **Variables** (Settings → Environment Variables, entorno Production):
  - `DATABASE_URL`: pooler de Supabase en modo **transacción** (puerto 6543, ver §6).
  - `SUPABASE_URL`: `https://<ref>.supabase.co`. De ella se derivan el JWKS, el issuer y la
    audiencia.
  - `CORS_ORIGIN`: la web de Vercel, `capacitor://localhost`, `https://localhost` y, si hace
    falta, `http://localhost:5173`, separados por comas.
  - `NODE_ENV=production`, `LOG_LEVEL=info`.
  - `DIRECT_URL` **no** hace falta en Vercel.
- Tras cambiar una variable hay que **volver a desplegar** (Deployments → último → Redeploy)
  para que la función la lea.
- **Logs:** Deployments → despliegue → Logs, o la pestaña Logs del proyecto. Un error de
  configuración (variable que falta o mal escrita) aparece al arrancar la función con la lista
  de variables inválidas.
- **Volver atrás:** Deployments → un despliegue anterior que funcionaba → Promote to
  Production (o Instant Rollback).

### Web (`personal-os`)

- Build de Vite sobre `app/` (salida `dist/`). `app/vercel.json` reescribe las rutas a
  `index.html` y fija cabeceras de seguridad y caché.
- **Variables:** `VITE_API_URL` (la URL de la API, sin barra final), `VITE_SUPABASE_URL` y
  `VITE_SUPABASE_PUBLISHABLE_KEY`. Son públicas y se incrustan al compilar: si cambian, hay que
  volver a desplegar.
- Si cambia el dominio de la web, súmalo a `CORS_ORIGIN` de la API.

### Comprobaciones rápidas

```bash
curl -s https://personal-os-api-mu.vercel.app/api/v1/health         # {"data":{"status":"ok",...}}
curl -s https://personal-os-api-mu.vercel.app/api/v1/health/ready   # comprueba la base
```

`/health/ready` responde 503 si la API no llega a la base (proyecto pausado, `DATABASE_URL`
mal o contraseña rotada sin actualizar Vercel).

---

## 3. Operación en Supabase

- **Usuarios:** Authentication → Users. El registro está **desactivado** (Authentication →
  Sign In / Providers → «Allow new users to sign up» apagado). El único usuario se crea o
  invita desde ahí.
- **Recuperación de clave:** la app pide un **código de 6 dígitos** por correo.
  - El correo sale por un **SMTP propio de Gmail** (Authentication → Emails → SMTP Settings),
    con una contraseña de aplicación de Google (ver §5).
  - La plantilla «Reset password» muestra `{{ .Token }}` y su asunto es «Tu código para
    Personal OS».
  - Longitud del código: 6 (Authentication → Providers → Email).
- **Seguridad de los datos:** todas las tablas de `public` tienen RLS activo **sin políticas**
  y los roles `anon` y `authenticated` no tienen permisos (migraciones `0002` y `0003`). La API
  se conecta con el rol `postgres`, que no está sujeto a RLS. Tras cualquier migración, revisa
  Advisors → Security: no debe haber errores.
- **Migraciones:** viven en `backend/prisma/migrations/`. Se aplican con
  `corepack pnpm db:deploy` desde `backend/` (usa `DIRECT_URL`) o pegando el `migration.sql` en
  el editor SQL del panel (así se aplicaron las tres actuales). Ojo: `db:deploy` se guía por
  la tabla `_prisma_migrations`; si una migración se aplicó a mano y no figura ahí, márcala
  como aplicada con `corepack pnpm prisma migrate resolve --applied <nombre>` antes de usar
  `db:deploy`.
- **Límites del plan gratuito:** 500 MB de base de datos y pausa tras 7 días sin actividad
  (ver §4). El uso se ve en Project Settings → Usage.

---

## 4. Supabase sin pausa (cron)

El plan gratuito pausa el proyecto si pasa una semana sin actividad. Para evitarlo,
`backend/vercel.json` define un **cron diario** de Vercel:

```json
"crons": [{ "path": "/api/v1/health/ready", "schedule": "0 12 * * *" }]
```

Cada día a las 12:00 UTC Vercel llama a `/api/v1/health/ready`, que hace `SELECT 1` en la base.

- Se comprueba en Vercel → `personal-os-api` → Settings → Cron Jobs (y sus ejecuciones en
  Logs).
- Los crons solo corren en el despliegue de **producción**.
- Si aun así el proyecto se pausa, se reanuda desde el panel de Supabase (Restore project); los
  datos no se pierden. Después, comprueba `/health/ready`.

---

### Recordatorios de tareas

La migración `0004_recordatorios` programa en Supabase (`pg_cron`) una revisión por minuto. Si hay
una tarea pendiente que vence en la próxima hora, llama a `POST /api/v1/internal/recordatorios` y la
API manda el aviso por Firebase. El secreto de esa llamada lo genera la base y vive en Vault
(`recordatorios_cron`). La API necesita `FIREBASE_SERVICE_ACCOUNT` (el JSON de la cuenta de
servicio). Si cambia la dirección de la API, hay que volver a programar el trabajo `recordatorios`.

Para ver si funciona, en el editor SQL:

```sql
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
select status_code, content, created from net._http_response order by created desc limit 5;
```

## 5. Rotar claves

Después de cualquier rotación, ejecuta la prueba de humo (§8).

### Contraseña de la base de datos

1. Supabase → Project Settings → Database → **Reset database password**. Guárdala en tu
   gestor de contraseñas.
2. Vercel → `personal-os-api` → actualiza `DATABASE_URL` (pooler de transacción, puerto 6543)
   con la clave nueva y **vuelve a desplegar**.
3. Actualiza `DATABASE_URL` y `DIRECT_URL` de tu `.env` local.

Hasta el paso 2, `/health/ready` responde 503.

### Contraseña de aplicación de Gmail (SMTP)

1. En la cuenta de Google que envía los correos: Seguridad → Verificación en dos pasos →
   **Contraseñas de aplicaciones**. Crea una nueva (p. ej. «Supabase Personal OS»).
2. Supabase → Authentication → Emails → SMTP Settings: pega la nueva contraseña y guarda.
3. Prueba «¿Olvidaste tu clave?» en la app: debe llegar el código.
4. Revoca la contraseña de aplicación anterior en Google.

### Claves de Supabase (publicable y secreta)

- La app usa solo la **clave publicable** (`sb_publishable_…`). Es pública por diseño y no da
  acceso a las tablas. Si se rota (Project Settings → API Keys), actualiza
  `VITE_SUPABASE_PUBLISHABLE_KEY` en Vercel (`personal-os`), en `app/.env.local` y en
  `app/.env.example`, vuelve a desplegar la web y **regenera el APK** (§7): la clave va dentro.
- La API no usa la clave secreta ni la `service_role`: verifica los tokens con el JWKS público.
  No las cargues en Vercel.

### Claves de firma de los JWT

Se rotan en Supabase → Project Settings → JWT Keys. La API descarga el JWKS y lo guarda en caché
unos minutos; ante una clave desconocida lo vuelve a pedir, así que no hay que cambiar nada en
Vercel. Las sesiones abiertas se invalidan
cuando se revoca la clave anterior: hay que volver a iniciar sesión.

### Clave del usuario de la app

Desde la propia app (Cuenta → Cambiar clave) o con «¿Olvidaste tu clave?».

### Keystore del APK

No se rota: si se pierde o se cambia, el APK nuevo no se instala encima del anterior. Ver
`app/LEEME-android.md`.

---

## 6. Conexiones a la base: IPv6 y pooler

El host directo `db.<ref>.supabase.co` **solo tiene dirección IPv6** y desde muchas redes
domésticas no resuelve (`ENOTFOUND` o `ENETUNREACH`). Por eso se usa siempre el **pooler**
(Supavisor), que tiene IPv4. Panel de Supabase → **Connect**:

| Variable       | Modo del pooler | Host y puerto                              | Usuario          | Uso                                               |
| -------------- | --------------- | ------------------------------------------ | ---------------- | ------------------------------------------------- |
| `DATABASE_URL` | Transacción     | `aws-2-us-east-1.pooler.supabase.com:6543` | `postgres.<ref>` | La API (Vercel y local)                           |
| `DIRECT_URL`   | Sesión          | `aws-2-us-east-1.pooler.supabase.com:5432` | `postgres.<ref>` | `pnpm db:deploy`, `pg_dump` y `scripts/migracion` |

- El modo transacción no admite migraciones ni sentencias preparadas de larga vida: para eso
  está el modo sesión.
- Si la contraseña tiene caracteres especiales (`@`, `:`, `/`, `#`…), codifícalos en la URL
  (`encodeURIComponent`).

---

## 7. Copias de seguridad

### Backups automáticos de Supabase

Revisa en Database → Backups qué copias ofrece el plan del proyecto. El plan gratuito no
garantiza copias restaurables desde el panel ni restauración a un punto en el tiempo, así que
**la copia propia de abajo es la que vale**. Si el panel ofrece una copia, Restore sobrescribe
la base actual.

### Copia propia con `pg_dump`

Para guardar copias más antiguas o fuera de Supabase, haz un volcado por el pooler en modo
sesión (necesitas `pg_dump` instalado, de la misma versión mayor que el servidor o superior; la
versión se ve en Project Settings → Infrastructure):

```powershell
$env:DIRECT_URL = Read-Host "DIRECT_URL"
$fecha = Get-Date -Format "yyyy-MM-dd"
New-Item -ItemType Directory -Force backups | Out-Null
pg_dump $env:DIRECT_URL --schema=public --no-owner --no-privileges -Fc -f "backups\personal-os-$fecha.dump"
Remove-Item Env:DIRECT_URL
```

- `backups/` está ignorado por Git. Guarda una copia fuera del equipo (por ejemplo, cifrada en
  la nube).
- Restaurar sobre una base vacía con el esquema ya creado:
  `pg_restore --data-only --no-owner -d $env:DIRECT_URL backups\personal-os-<fecha>.dump`.
  Después, reajusta las secuencias de `id` (el script de `scripts/migracion/` muestra cómo).
- Los usuarios de Auth no están en `public`: si hubiera que rehacer el proyecto, se crea el
  usuario de nuevo y se actualiza `users.auth_user_id` con su UUID.

---

## 8. Prueba de humo

`scripts/smoke-api.mjs` inicia sesión de verdad en Supabase Auth y llama a los endpoints
principales de la API desplegada (`/health/ready`, `/me`, listados, métricas con
`anillos` y búsqueda). Pide el correo y la
clave por teclado (la clave no se muestra) y nunca imprime el token.

```bash
node scripts/smoke-api.mjs
```

- Variables opcionales: `API_URL` (por defecto la de producción), `SUPABASE_URL` y
  `SUPABASE_PUBLISHABLE_KEY`. Para probar un despliegue de vista previa:
  `API_URL=https://<preview>.vercel.app node scripts/smoke-api.mjs`.
- Sale con código 1 si algún endpoint falla.

Úsala tras cada despliegue importante, tras rotar claves y tras reanudar Supabase.

---

## 9. Regenerar el APK

La interfaz va empaquetada dentro del APK, así que hay que regenerarlo cuando cambie la app o
sus variables `VITE_*` (URL de la API o clave publicable). Los cambios solo de la API no lo
requieren.

- **Depuración, en GitHub:** Actions → **APK** → Run workflow sobre la rama deseada. El APK
  queda en el artefacto `personal-os-apk` de esa ejecución.
- **Firmado, para el teléfono de todos los días:** en local, con el keystore propio. Pasos en
  [`app/LEEME-android.md`](../app/LEEME-android.md). Instálalo encima del anterior para
  conservar la sesión; si el keystore cambió, hay que desinstalar primero.

---

## 10. Comprobar que no hay secretos versionados

```bash
git status --short
git ls-files | grep -E '(^|/)\.env(\.local)?$' && echo "¡OJO! .env versionado" || echo "OK: ningún .env en Git"
```
