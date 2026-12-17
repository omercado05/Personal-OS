# Plan 1 — Backend en Supabase + Vercel: plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIO: usar superpowers:subagent-driven-development o
> superpowers:executing-plans para ejecutar este plan tarea por tarea. Los pasos usan casillas
> (`- [ ]`) para el seguimiento.

**Objetivo:** dejar la API Fastify funcionando en Vercel contra Supabase (Postgres + Auth), con
el script de migración de datos MySQL → Supabase probado, para que el Plan 2 (app Ionic) construya
sobre ella.

**Arquitectura:**
- Prisma pasa de MySQL a Postgres, con `@prisma/adapter-pg` y el pooler de Supabase.
- La búsqueda sin tildes pero con ñ se resuelve con una función SQL `sin_tildes` y un filtro de
  IDs en SQL parametrizado; el resto de cada consulta sigue en Prisma.
- La verificación de JWT pasa a apuntar al JWKS de Supabase Auth.
- La API se despliega como proyecto propio de Vercel, en `iad1`.

**Stack:** Node 24, pnpm 12, Fastify 5, Prisma 7.10.1 (`@prisma/adapter-pg`), Zod 4, jose 6,
Vitest; Supabase (Postgres 17, Auth); Vercel (Hobby).

**Spec:** `docs/superpowers/specs/2026-12-17-personal-os-ionic-vercel-supabase-design.md`
(secciones 6, 8 y 9). El Plan 2 cubre las secciones 7, 9 (app y APK) y 10.5–10.8.

**Fuera de este plan (van en el Plan 2, en el corte final):**
- Eliminar `docker/`, `docker-compose.yml`, los scripts de backup, el job `scripts` del CI y
  `frontend/`.
- La carga definitiva de datos.

Hasta entonces, la instalación en Docker de casa sigue siendo la que se usa. Por eso el script de
migración se diseña para poder **re-ejecutarse** (vacía las tablas y recarga).

## Restricciones globales

- Solo Vercel y Supabase, en planes gratuitos. Nada de Upstash ni servicios extra.
- Supabase:
  - Proyecto nuevo `personal-os`, región `us-east-1`.
  - RLS activado en todas las tablas, sin políticas.
  - Revocar a `anon` y `authenticated` sobre el esquema `public`.
- Vercel:
  - Proyecto `personal-os-api`, equipo `app-canciones`, región de funciones `iad1`.
  - Cron diario a `GET /api/v1/health/ready`.
- Conexiones a la base:
  - `DATABASE_URL` = pooler en modo transacción (puerto 6543).
  - `DIRECT_URL` = conexión directa (puerto 5432), solo para migraciones y el script de
    migración.
- JWT:
  - JWKS en `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`.
  - Issuer `${SUPABASE_URL}/auth/v1`.
  - Audience `authenticated`.
- `users.stack_user_id` pasa a `users.auth_user_id` (UUID, claim `sub`).
- CORS: el dominio web de Vercel, `capacitor://localhost`, `https://localhost` y
  `http://localhost:5173`, separados por comas en `CORS_ORIGIN`.
- Búsqueda:
  - Ignora mayúsculas y tildes de vocales (á é í ó ú ü), pero la ñ es una letra distinta.
  - Nunca se concatena texto del usuario en SQL.
- No cambia ningún contrato de `/api/v1`, salvo que `/me` devuelve `authUserId` en lugar de
  `stackUserId`.
- Comentarios y mensajes en español, siguiendo el estilo actual del código.
- Commits: `tipo(ámbito): descripción` en español, como en el historial.
- La carpeta `project/` nunca se commitea. No se escriben credenciales en el repositorio.
- Acciones que el usuario hace él mismo (nunca Claude):
  - Escribir contraseñas.
  - Crear el usuario de Supabase Auth.
  - Editar la plantilla de correo.
- Crear recursos en Supabase o Vercel requiere un «sí» explícito del usuario en el chat, justo
  antes de hacerlo.

## Foco de revisión

1. **Un término con `%`, `_` o `\`** («50%», «mi_var») busca ese texto literal, no un comodín.
   Test en la Tarea 3.
2. **Tildes sí, ñ no:** «cafe» encuentra «CAFÉ»; «año» no encuentra «ano», y viceversa. La
   función SQL `sin_tildes` y `fold` de JS dan el mismo resultado. Tests en las Tareas 2 y 3.
3. **Un JWT válido de Supabase con `role` distinto de `authenticated`** (por ejemplo, la clave
   `anon` antigua) o de otro proyecto recibe 401. Test en la Tarea 4.
4. **Una petición desde el APK** (`Origin: capacitor://localhost` o `https://localhost`) pasa
   el preflight CORS, y un origen desconocido no recibe `Access-Control-Allow-Origin`. Test en la
   Tarea 5.
5. **Tras migrar los datos**, el siguiente `INSERT` no choca con un ID existente (secuencias
   reajustadas). Las fechas conservan el mismo instante UTC, así que una tarea que vencía hoy
   sigue venciendo hoy. Tests en la Tarea 7.

---

### Tarea 1: Prisma sobre Postgres

**Archivos:**
- Modificar:
  - `.gitignore` (agregar `project/` y `prototipos/`)
  - `backend/prisma/schema.prisma`
  - `backend/prisma.config.ts`
  - `backend/src/lib/prisma.ts`
  - `backend/src/config/env.ts`
  - `backend/vitest.config.ts`
  - `backend/package.json`
  - `backend/src/repositories/user.repository.ts`
  - `backend/src/services/user.service.ts`
  - `backend/src/schemas/auth.schema.ts`
  - Los `*.routes.test.ts` que usan `stackUserId`
- Borrar: `backend/prisma/migrations/2026101*`, `2026111*` y `migration_lock.toml`
- Crear:
  - `backend/prisma/migrations/0001_init/migration.sql`
  - `backend/prisma/migrations/migration_lock.toml`
  - `backend/src/config/env.test.ts`

**Interfaces:**
- Produce:
  - `env.databaseUrl: string`, que debe empezar por `postgres://` o `postgresql://`.
  - Modelo `User.authUserId: string` (`@map("auth_user_id") @db.Uuid @unique`).
  - `UserRecord.authUserId`, y el DTO de `/me` expone `authUserId`.

- [ ] **Paso 1: Rama y commit del diseño.**
  - `git switch -c migracion/backend-supabase`.
  - Agregar `project/` y `prototipos/` a `.gitignore`.
  - Commit `docs: diseño de la migración a Ionic, Vercel y Supabase` con `.gitignore` y la spec.
    Commitear por ruta, sin `git add .`.

- [ ] **Paso 2: Test de entorno que falla.** En `src/config/env.test.ts`, con `vi.resetModules()`
  y `vi.stubEnv`:
  - `it("acepta DATABASE_URL postgresql://")`: importar `./env.js` con
    `postgresql://u:p@h:6543/postgres` y comprobar `env.databaseUrl` igual a ese valor.
  - `it("rechaza DATABASE_URL mysql://")`: `await expect(import("./env.js")).rejects.toThrow(/postgres/)`.

- [ ] **Paso 3: Comprobar que falla.**
  - Ejecutar: `pnpm vitest run src/config/env.test.ts`.
  - Esperado: FAIL; el primer caso lanza por el esquema `mysql://`.

- [ ] **Paso 4: Implementar.**
  - `env.ts`: el `refine` acepta `postgres://` o `postgresql://`, con el mensaje «DATABASE_URL
    debe usar el esquema postgresql://».
  - `vitest.config.ts`: `DATABASE_URL: "postgresql://test:test@127.0.0.1:5432/personal_os_test"`.
  - `schema.prisma`: `provider = "postgresql"`. `stackUserId` pasa a
    `authUserId String @unique @map("auth_user_id") @db.Uuid`. Quitar los `@db.VarChar`/`@db.Text`
    no es necesario: son válidos en Postgres.
  - `prisma.config.ts`: `datasource.url = process.env.DIRECT_URL ?? process.env.DATABASE_URL ??
    "postgresql://user:password@localhost:5432/postgres"`. La CLI migra por la conexión directa.
  - `lib/prisma.ts`: `new PrismaPg({ connectionString: env.databaseUrl })` de
    `@prisma/adapter-pg`.
  - `package.json`: quitar `@prisma/adapter-mariadb` y agregar `@prisma/adapter-pg@7.10.1` (la
    misma versión que `@prisma/client`).
  - Renombrar `stackUserId` a `authUserId` en el repositorio, el servicio, el schema de claims y
    los tests de rutas.

- [ ] **Paso 5: Migración inicial.** Borrar las migraciones MySQL y generar la nueva sin base de
  datos:

  ```powershell
  pnpm prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script -o prisma/migrations/0001_init/migration.sql
  ```

  `migration_lock.toml` lleva `provider = "postgresql"`.

- [ ] **Paso 6: Verificar.**
  - Ejecutar: `pnpm prisma generate && pnpm typecheck && pnpm test`.
  - Esperado: todo en verde, y `migration.sql` contiene `CREATE TYPE "TaskStatus"` y
    `"auth_user_id" UUID NOT NULL`.

- [ ] **Paso 7: Commit.** `refactor(db): Prisma sobre Postgres con adapter-pg`.

### Tarea 2: Función `sin_tildes`, RLS y permisos

**Archivos:**
- Crear:
  - `backend/prisma/migrations/0002_busqueda_y_seguridad/migration.sql`
  - `backend/src/lib/fold-cases.ts`
- Modificar:
  - `backend/src/lib/text-search.ts` (mover y exportar `fold` desde `search.repository.ts`)
  - `backend/src/lib/text-search.test.ts`
  - `backend/src/repositories/search.repository.ts` (importar `fold`)

**Interfaces:**
- Produce:
  - `fold(text: string): string`, exportado desde `lib/text-search.ts`. Mismo comportamiento que
    hoy.
  - `FOLD_CASES: ReadonlyArray<[entrada: string, esperado: string]>` en `lib/fold-cases.ts`.
  - La función SQL `public.sin_tildes(text) RETURNS text IMMUTABLE`.

- [ ] **Paso 1: Casos compartidos y test que falla.** `FOLD_CASES` incluye como mínimo:
  - `["Café", "cafe"]`
  - `["AÑO", "año"]`
  - `["Pingüino", "pinguino"]`
  - `["ÁÉÍÓÚ", "aeiou"]`
  - `["niño", "niño"]`
  - `["50%_x", "50%_x"]`

  En `text-search.test.ts`: `it.each(FOLD_CASES)("fold(%s) = %s", (a, b) => expect(fold(a)).toBe(b))`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `pnpm vitest run src/lib/text-search.test.ts`.
  - Esperado: FAIL, porque `fold` no se exporta desde `text-search`.

- [ ] **Paso 3: Implementar.**
  - Mover `foldChar` y `fold` a `lib/text-search.ts` (exportar `fold`) e importarlo en
    `search.repository.ts`.
  - Escribir `0002_busqueda_y_seguridad/migration.sql`:

  ```sql
  -- Minúsculas y sin tildes de vocales; la ñ se conserva (año ≠ ano). Debe coincidir con fold() de lib/text-search.ts.
  CREATE OR REPLACE FUNCTION public.sin_tildes(t text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
    AS $$ SELECT translate(lower(t), 'áéíóúüàèìòùâêîôûäëïö', 'aeiouuaeiouaeiouaeio') $$;
  -- RLS sin políticas: solo la API (rol postgres) accede a los datos.
  ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
  -- …lo mismo para knowledge_entries, tags, knowledge_entry_tags, projects, project_technologies, tasks y _prisma_migrations
  REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
  REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
  REVOKE EXECUTE ON FUNCTION public.sin_tildes(text) FROM anon, authenticated, public;
  ```

  Si `fold` de JS pliega más caracteres que los que cubre `translate` (por ejemplo, la `ö` en
  mayúsculas), se amplía la lista del `translate` hasta que todos los `FOLD_CASES` coincidan. La
  comprobación contra la base real se hace en la Tarea 6.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(db): función sin_tildes, RLS y permisos revocados`.

### Tarea 3: Búsqueda por texto sobre Postgres

**Archivos:**
- Crear:
  - `backend/src/repositories/text-match.ts`
  - `backend/src/repositories/text-match.test.ts`
- Modificar:
  - `backend/src/lib/text-search.ts` (agregar `escapeLike`; `everyTermMatches` se elimina cuando
    deja de usarse)
  - `backend/src/repositories/knowledge.repository.ts`
  - `backend/src/repositories/project.repository.ts`
  - `backend/src/repositories/task.repository.ts` (las dos llamadas actuales)
  - `backend/src/repositories/search.repository.ts`
  - `backend/src/repositories/list-filters.test.ts`
  - `backend/src/repositories/search.repository.test.ts`

**Interfaces:**
- Consume: `fold`, `searchTerms` (Tarea 2 / existentes).
- Produce:
  - `escapeLike(term: string): string`: antepone `\` a `\`, `%` y `_`.
  - `matchingKnowledgeIds(userId: bigint, terms: string[]): Promise<bigint[]>`: busca en título,
    contenido y nombre de etiqueta.
  - `matchingProjectIds(userId: bigint, terms: string[]): Promise<bigint[]>`: busca en nombre,
    descripción y nombre de tecnología.
  - `matchingTaskIds(userId: bigint, terms: string[]): Promise<bigint[]>`: busca en título y
    descripción.

  Las tres exigen que **cada** término aparezca en **algún** campo. Se arman con `Prisma.sql` y
  `Prisma.join`, y la condición de cada campo es
  `public.sin_tildes(campo) LIKE '%' || ${escapeLike(fold(term))} || '%' ESCAPE '\'`. Se ejecutan
  con `prisma.$queryRaw<{ id: bigint }[]>`. Las etiquetas y tecnologías van con
  `EXISTS (SELECT 1 …)`.
- Los repositorios cambian `everyTermMatches(...)` por `{ id: { in: await matching…Ids(userId, terms) } }`
  cuando hay términos. Sin términos, no agregan el filtro.

- [ ] **Paso 1: Tests que fallan.** En `text-match.test.ts`, con `prisma.$queryRaw` simulado
  capturando el `Prisma.Sql` (`.sql` y `.values`):
  - `escapeLike("50%_a\\b")` devuelve `"50\\%\\_a\\\\b"`.
  - `matchingKnowledgeIds(1n, ["Café", "año"])`:
    - `values` contiene `"cafe"` y `"año"`.
    - `sql` contiene `sin_tildes` y `ESCAPE`.
    - Ningún texto del usuario aparece dentro de `sql`.
  - `matchingKnowledgeIds(1n, ["50%"])`: `values` contiene `"50\\%"`.
  - Devuelve los `id` de las filas simuladas.

  En `list-filters.test.ts`, reescribir las tres aserciones de `where.AND` para comprobar
  `where.id` igual a `{ in: [7n] }`, con `$queryRaw` devolviendo `[{ id: 7n }]`. Mantener las de
  `category`, `tags` y `status`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `pnpm vitest run src/repositories`.
  - Esperado: FAIL, porque `text-match.js` no existe.

- [ ] **Paso 3: Implementar** `text-match.ts`, `escapeLike` y los cambios en los cuatro
  repositorios, según las interfaces. En `search.repository.ts` se calculan los IDs una vez por
  tipo incluido y se reutilizan en `findMany` y en `count`. En `search.repository.test.ts`, agregar
  `$queryRaw` al mock con los IDs de las filas falsas.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `pnpm lint && pnpm typecheck && pnpm test`.
  - Esperado: PASS, y `grep -rn "everyTermMatches" src` no devuelve nada.

- [ ] **Paso 5: Commit.** `feat(search): búsqueda sin tildes con ñ sobre Postgres`.

### Tarea 4: Supabase Auth en el verificador

**Archivos:**
- Modificar:
  - `backend/src/config/env.ts`
  - `backend/src/auth/config.ts`
  - `backend/src/auth/config.test.ts`
  - `backend/src/schemas/auth.schema.ts`
  - `backend/src/auth/jwt-verifier.test.ts`
  - `backend/vitest.config.ts`

**Interfaces:**
- Produce:
  - Variables `SUPABASE_URL` (url), `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER` y
    `SUPABASE_JWT_AUDIENCE` (opcionales). Las `HEXCLAVE_*` desaparecen de `env.ts`.
  - `resolveAuthConfig(supabase = env.supabase): AuthConfig | null`:
    - Sin nada configurado devuelve `null`.
    - Con `SUPABASE_URL` deriva `jwksUrl = ${url}/auth/v1/.well-known/jwks.json`,
      `issuer = ${url}/auth/v1` y `audience = "authenticated"`.
    - Las variables explícitas tienen prioridad.
  - `accessTokenClaimsSchema` exige `role: z.literal("authenticated")`. Ya no lee `name`; lo toma
    de `user_metadata.full_name` si existe.

- [ ] **Paso 1: Tests que fallan.**
  - En `config.test.ts`, reemplazar los casos de Hexclave por:
    - `it("devuelve null si no hay nada configurado")`.
    - `it("deriva jwks, issuer y audience de SUPABASE_URL")`, con
      `https://abc.supabase.co` →
      `{ jwksUrl: "https://abc.supabase.co/auth/v1/.well-known/jwks.json", issuer: "https://abc.supabase.co/auth/v1", audience: "authenticated" }`.
    - `it("prioriza las variables explícitas")`.
    - `it("quita la barra final de SUPABASE_URL")`.
  - En `jwt-verifier.test.ts`, los tokens de prueba llevan `role: "authenticated"`, issuer
    `https://abc.supabase.co/auth/v1` y audience `authenticated`. Agregar:
    - `it("rechaza (401) un token con role anon")`.
    - `it("rechaza (401) un token sin role")`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `pnpm vitest run src/auth`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar** según las interfaces. En `vitest.config.ts`, cambiar las
  `HEXCLAVE_*` por `SUPABASE_URL: "https://abc.supabase.co"`. Actualizar el mensaje de error de
  configuración incompleta.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `pnpm test && pnpm typecheck`.
  - Esperado: PASS, y `grep -rni hexclave src` no devuelve nada.

- [ ] **Paso 5: Commit.** `feat(auth): verificar tokens de Supabase Auth`.

### Tarea 5: Preparar la API para Vercel

**Archivos:**
- Crear:
  - `backend/vercel.json`
  - El punto de entrada que pida Vercel para Fastify (ver Paso 1)
  - `backend/src/middleware/cors.test.ts`
- Modificar:
  - `backend/src/app.ts` (`trustProxy`)
  - `backend/src/middleware/rate-limit.ts` (comentarios: MySQL → Postgres, y la limitación de
    serverless)
  - `backend/src/server.ts` (solo si el punto de entrada lo requiere)
  - `.env.example`

**Interfaces:**
- Consume: `buildApp(options?)` (existente).
- Produce: la app desplegable en Vercel. `vercel.json` lleva `"regions": ["iad1"]` y
  `"crons": [{ "path": "/api/v1/health/ready", "schedule": "0 12 * * *" }]`.

- [ ] **Paso 1: Consultar la documentación vigente de Vercel para Fastify**
  (`search_vercel_documentation` con la consulta «Fastify»). Seguir el mecanismo que indique: un
  export por defecto de la instancia, o una función en `api/` que reenvíe a `buildApp()`.
  Anotar en el commit cuál se usó.

- [ ] **Paso 2: Tests que fallan.** En `cors.test.ts`, con `buildApp()` y
  `CORS_ORIGIN = "https://personal-os.vercel.app,capacitor://localhost,https://localhost,http://localhost:5173"`
  (con `vi.stubEnv` antes de importar):
  - `OPTIONS /api/v1/health` con `Origin: capacitor://localhost` y
    `Access-Control-Request-Method: GET` responde 204 con
    `access-control-allow-origin: capacitor://localhost`.
  - Lo mismo para `https://localhost`.
  - Con `Origin: https://malicioso.example` no hay cabecera `access-control-allow-origin`.

- [ ] **Paso 3: Comprobar que falla o pasa.**
  - Ejecutar: `pnpm vitest run src/middleware/cors.test.ts`.
  - Si ya pasa (`parseCorsOrigins` ya admite listas), se conserva como test de regresión.

- [ ] **Paso 4: Implementar.**
  - `trustProxy: true`. En Vercel, `x-forwarded-for` lo pone la plataforma. Actualizar el
    comentario.
  - Crear el punto de entrada y `vercel.json`.
  - `.env.example`: reemplazar el bloque de MySQL y Hexclave por:
    - `DATABASE_URL`, `DIRECT_URL`.
    - `SUPABASE_URL`, `SUPABASE_JWT_AUDIENCE` (opcional).
    - `CORS_ORIGIN`, con los cuatro orígenes.
    - Las variables de la app (`VITE_API_URL`, `VITE_SUPABASE_URL`,
      `VITE_SUPABASE_PUBLISHABLE_KEY`), con un comentario de dónde sale cada una.

- [ ] **Paso 5: Verificar.**
  - Ejecutar: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
  - Esperado: PASS.

- [ ] **Paso 6: Commit.** `feat(deploy): API lista para Vercel (CORS, proxy y cron)`.

### Tarea 6: Supabase y Vercel en vivo

Esta tarea opera sobre servicios reales. Antes de cada creación, pedir el «sí» del usuario.

**Archivos:**
- Crear: `scripts/smoke-api.mjs`
- Modificar: `docs/runbook.md` (sección «Producción en Vercel + Supabase»)

**Interfaces:**
- Consume: las migraciones `0001` y `0002`, y el punto de entrada de la Tarea 5.
- Produce:
  - Proyecto Supabase `personal-os` (ref anotada en el runbook).
  - Proyecto Vercel `personal-os-api` con URL pública.
  - `scripts/smoke-api.mjs`: pide correo y clave por consola (entrada oculta), obtiene un token
    con `POST {SUPABASE_URL}/auth/v1/token?grant_type=password` y la clave publicable, y
    llama a `GET {API}/api/v1/me`. Imprime solo el código de estado y `authUserId`.

- [ ] **Paso 1: Crear el proyecto de Supabase** `personal-os` en `us-east-1`, con la herramienta
  de Supabase (`get_cost` → `confirm_cost` → `create_project`), tras el «sí» del usuario.

- [ ] **Paso 2: Aplicar las migraciones** desde `backend/`, con `DIRECT_URL` en un `.env` local
  que no se commitea:

  ```powershell
  pnpm prisma migrate deploy
  ```

  Esperado: «2 migrations applied».

- [ ] **Paso 3: Comprobar la búsqueda y la seguridad en la base real.**
  - Con `execute_sql`, por cada caso de `FOLD_CASES`: `SELECT public.sin_tildes('<entrada>')`
    debe devolver `<esperado>`. Si alguno no coincide, se vuelve a la Tarea 2 y se amplía el
    `translate`.
  - `get_advisors` de tipo `security` debe devolver 0 errores.
  - `SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity`
    debe devolver 0 filas.

- [ ] **Paso 4: Configuración de Auth.** Pasos que hace el usuario en el panel, guiado con los
  enlaces exactos:
  - Desactivar el registro.
  - Código OTP de 6 dígitos.
  - Plantilla «Reset password» con `{{ .Token }}`.
  - Crear su usuario con su clave.

- [ ] **Paso 5: Crear el proyecto de Vercel** `personal-os-api` en el equipo `app-canciones`,
  con raíz `backend/`, tras el «sí» del usuario. Variables:
  - `DATABASE_URL` (pooler, 6543).
  - `SUPABASE_URL`.
  - `CORS_ORIGIN`.
  - `NODE_ENV=production`.

  Desplegar y revisar los logs de build.

- [ ] **Paso 6: Prueba de humo.**
  - `GET https://<api>/api/v1/health/ready` → 200.
  - El usuario ejecuta `node scripts/smoke-api.mjs` → «200», con su `authUserId`.
  - Con un token manipulado → 401.

- [ ] **Paso 7: Commit.** `docs(runbook): producción en Vercel y Supabase` junto con
  `scripts/smoke-api.mjs`.

### Tarea 7: Script de migración de datos MySQL → Supabase

**Archivos:**
- Crear:
  - `scripts/migracion/package.json` (dependencias `mysql2` y `pg`; `"type": "module"`)
  - `scripts/migracion/transformar.mjs`
  - `scripts/migracion/transformar.test.mjs` (con `node:test`)
  - `scripts/migracion/migrar.mjs`
  - `scripts/migracion/LEEME.md`

**Interfaces:**
- Produce:
  - `TABLAS_EN_ORDEN`: `["users", "tags", "knowledge_entries", "knowledge_entry_tags", "projects", "project_technologies", "tasks"]`.
  - `transformarUsuario(fila, authUserId): object`: cambia `stack_user_id` por `auth_user_id`.
  - `validarUnSoloUsuario(filasUsers): void`: lanza «Se esperaba un único usuario y hay N».
  - `sqlReajusteSecuencia(tabla): string`, que devuelve:

    ```sql
    SELECT setval(pg_get_serial_sequence('"<tabla>"', 'id'), COALESCE((SELECT MAX(id) FROM "<tabla>"), 1), (SELECT MAX(id) IS NOT NULL FROM "<tabla>"))
    ```

    Solo para las tablas con `id`: `users`, `tags`, `knowledge_entries`, `projects` y `tasks`.
  - `migrar.mjs --auth-user-id <uuid> [--reemplazar]`. Lee `MYSQL_URL` y `DIRECT_URL` del
    entorno.

- [ ] **Paso 1: Tests que fallan** en `transformar.test.mjs`:
  - `transformarUsuario({ id: "1", stack_user_id: "x", email: "a@b" }, "uuid")` devuelve
    `{ id: "1", auth_user_id: "uuid", email: "a@b" }`, sin `stack_user_id`.
  - `validarUnSoloUsuario([{}, {}])` lanza con «hay 2».
  - `sqlReajusteSecuencia("tasks")` contiene `pg_get_serial_sequence('"tasks"', 'id')`.
  - Una fecha `new Date("2026-12-17T05:00:00.000Z")` sale intacta de la transformación de filas.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `node --test scripts/migracion/`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar `transformar.mjs` y `migrar.mjs`.**
  - mysql2 con `timezone: "Z"`, `supportBigNumbers: true` y `bigNumberStrings: true`.
  - Todo dentro de una transacción de Postgres.
  - Con `--reemplazar`, primero
    `TRUNCATE users, tags, knowledge_entries, knowledge_entry_tags, projects, project_technologies, tasks RESTART IDENTITY CASCADE`.
  - Inserción por tabla en `TABLAS_EN_ORDEN`, conservando los IDs.
  - En `tasks`, `status` y `priority` se castean con `::"TaskStatus"` y `::"TaskPriority"`.
  - Después, `sqlReajusteSecuencia` por tabla.
  - Al final se imprime una tabla «tabla | MySQL | Supabase», y si algún conteo difiere, se sale
    con código 1 y se hace rollback.

- [ ] **Paso 4: Verificar los tests.**
  - Ejecutar: `node --test scripts/migracion/`.
  - Esperado: PASS.

- [ ] **Paso 5: Ensayo real.**
  - El usuario restaura el backup más reciente en un MySQL temporal:

    ```powershell
    docker run -d --name mysql-migracion -e MYSQL_ROOT_PASSWORD=temporal -p 3307:3306 mysql:8.4
    ```

    Luego importa el `.sql.gz` más reciente de `project/backups`, con los pasos que documenta
    `LEEME.md`.
  - Ejecutar `migrar.mjs --auth-user-id <uuid de la Tarea 6> --reemplazar`. Esperado: todos los
    conteos coinciden.
  - Comprobar `smoke-api.mjs`, y `GET /api/v1/search?q=cafe` con el token, que devuelve resultados
    si existían en MySQL.
  - Insertar una tarea de prueba por la API (201, sin choque de ID) y borrarla.

- [ ] **Paso 6: Commit.** `feat(migracion): script de datos MySQL a Supabase`. `LEEME.md`
  aclara que se vuelve a ejecutar con `--reemplazar` en el corte final del Plan 2.

### Tarea 8: CI y documentación del backend

**Archivos:**
- Modificar:
  - `.github/workflows/ci.yml`
  - `README.md` (Stack, Arquitectura, Puesta en marcha del backend, tabla de servicios)
  - `docs/runbook.md`

- [ ] **Paso 1:** en `ci.yml`, quitar el comentario que menciona MySQL y agregar un job
  `migracion` que ejecuta `node --test scripts/migracion/`. Se dejan los jobs `scripts` y
  `frontend` hasta el Plan 2.

- [ ] **Paso 2:** el README describe el backend nuevo:
  - Postgres en Supabase, Auth de Supabase y API en Vercel.
  - Desarrollo local contra el proyecto de Supabase (o `supabase start`, opcional).
  - Una nota de que la app web/Android llega con el Plan 2 y que el frontend Next.js queda como
    legado hasta entonces.

- [ ] **Paso 3: Verificar.**
  - Ejecutar: `pnpm format:check` en `backend/`.
  - Hacer push de la rama y abrir un PR (con autorización del usuario). El CI debe quedar en
    verde.

- [ ] **Paso 4: Commit.** `docs: backend en Vercel y Supabase`.
