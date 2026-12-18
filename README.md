# Personal OS

[![CI](https://github.com/omercado05/Personal-OS/actions/workflows/ci.yml/badge.svg)](https://github.com/omercado05/Personal-OS/actions/workflows/ci.yml)

Aplicación personal y privada para organizar en un solo sitio **conocimiento, proyectos y
tareas**. Es para una sola persona, se usa desde el navegador y desde una app de Android, y
corre entera en los planes gratuitos de **Vercel** (web y API) y **Supabase** (base de datos y
autenticación).

## Funcionalidades

- **Hoy**: la pantalla principal. Un núcleo con un anillo por módulo y el porcentaje del día,
  las tareas de hoy y las vencidas (se marcan desde ahí), el proyecto en curso, la última nota
  y «Tu actividad»: entradas por categoría, proyectos por estado y actividad de los últimos
  meses.
- **Tareas**: fecha de vencimiento, prioridad (baja, media, alta) y vínculo opcional a un
  proyecto. Se agrupan por día según la zona horaria del dispositivo, con las vencidas arriba
  y una tira semanal.
- **Proyectos**: estado (idea, planificación, en progreso, en pausa, completado, archivado),
  descripción, URL, repositorio, tecnologías y sus tareas.
- **Conocimiento**: notas con categoría (Programming, Linux, Networking, Databases,
  University, Coffee, Ideas, Projects, Other) y etiquetas libres. Filtros por categoría,
  etiqueta y texto.
- **Búsqueda global**: busca a la vez en notas, proyectos y tareas (títulos, contenido,
  etiquetas y tecnologías), con filtro por tipo. Ignora mayúsculas y tildes (café = cafe)
  pero distingue la ñ (año ≠ ano).
- **Cuenta**: inicio de sesión con correo y clave, recuperación con un código de 6 dígitos por
  correo, cambio de clave y ajuste de animaciones (completas, suaves o mínimas).
- **Interfaz «Órbita»**: tema oscuro con un color y un anillo por módulo, animaciones con GSAP
  que respetan «reducir movimiento», barra inferior en el móvil y columna lateral en pantallas
  anchas.

## Stack

| Capa          | Tecnología                                                                     |
| ------------- | ------------------------------------------------------------------------------ |
| App           | Ionic 9 + Vue 3 + TypeScript + Vite, Capacitor 9 para Android, GSAP y Chart.js |
| API           | Node.js 24, Fastify 5, TypeScript, validación con Zod                          |
| Base de datos | Postgres en Supabase, con Prisma 7 (`@prisma/adapter-pg`)                      |
| Autenticación | Supabase Auth; la API verifica el JWT con el JWKS del proyecto                 |
| Despliegue    | Vercel: la web estática y la API como función serverless (región `iad1`)       |
| Calidad       | Vitest, ESLint, Prettier y CI en GitHub Actions; pnpm con `corepack`           |

## Arquitectura

```text
            ┌──────────── app (Ionic + Vue 3) ─────────────┐
 Navegador ─┤  web estática en Vercel                       │
 Android  ──┤  APK con Capacitor (interfaz empaquetada)     │
            └───────┬───────────────────────────┬───────────┘
                    │ login / código / sesión    │ REST /api/v1 + Bearer JWT
                    ▼                            ▼
             Supabase Auth                 API Fastify (Vercel, serverless)
                    │  JWKS (firma del JWT)      │ Prisma + pooler (6543)
                    └────────────►  verifica ◄───┤
                                                 ▼
                                   Supabase Postgres (RLS activo, sin políticas)
```

- La app inicia sesión directamente contra Supabase Auth y manda el token a la API en
  `Authorization: Bearer …`. La API nunca ve contraseñas.
- La API sigue capas `routes → controllers → services → repositories` y filtra todos los
  datos por el usuario del token.
- Las tablas tienen RLS activo **sin políticas** y los roles `anon` y `authenticated` no tienen
  permisos: con la clave publicable no se puede leer nada. Solo la API, con el rol `postgres`,
  accede a los datos.
- El registro de usuarios está desactivado: el único usuario se crea desde el panel de
  Supabase.

```text
/
├─ app/                 # Ionic + Vue 3 + Capacitor (web y Android)
├─ backend/             # API Fastify + Prisma (schema y migraciones en prisma/)
├─ scripts/
│  ├─ migracion/        # migración única de los datos antiguos a Supabase
│  └─ smoke-api.mjs     # prueba de humo de la API desplegada
├─ docs/runbook.md      # guía de operación
├─ .github/workflows/   # CI y build del APK
└─ .env.example         # variables de la API y de la app
```

## Puesta en marcha local

No hace falta levantar ninguna base de datos: en desarrollo, la API usa el mismo proyecto de
Supabase.

### Requisitos

- Node 24.
- pnpm a través de `corepack` (viene con Node): `corepack pnpm …`. Cada proyecto fija su versión
  en `packageManager`.

### API (`backend/`)

1. Copia `.env.example` a `.env` en la raíz y completa `DATABASE_URL`, `DIRECT_URL` y
   `SUPABASE_URL` (los comentarios explican de dónde sale cada una).
2. Arranca la API:

   ```bash
   cd backend
   corepack pnpm install
   corepack pnpm dev          # http://localhost:4000/api/v1/health
   ```

`DIRECT_URL` usa el **pooler en modo sesión** (`aws-2-us-east-1.pooler.supabase.com:5432`,
usuario `postgres.<ref>`). El host directo `db.<ref>.supabase.co` solo tiene IPv6 y desde
muchas redes no resuelve.

### App (`app/`)

1. Copia `app/.env.example` a `app/.env.local`. Para usar la API local, cambia `VITE_API_URL` a
   `http://localhost:4000`.
2. Arranca la app:

   ```bash
   cd app
   corepack pnpm install
   corepack pnpm dev          # http://localhost:5173
   ```

La API local ya acepta `http://localhost:5173` en `CORS_ORIGIN`.

### Comandos

En `backend/` y en `app/`:

```bash
corepack pnpm dev            # servidor de desarrollo
corepack pnpm build          # build de producción
corepack pnpm typecheck      # tipos
corepack pnpm lint           # ESLint
corepack pnpm format:check   # Prettier
corepack pnpm test           # Vitest
```

Solo en `backend/`:

```bash
corepack pnpm db:deploy      # aplica las migraciones pendientes (usa DIRECT_URL)
corepack pnpm db:studio      # explorador visual de Prisma
```

Las migraciones están en `backend/prisma/migrations/` (`0001_init`,
`0002_busqueda_y_seguridad` y `0003_privilegios_por_defecto`) y se guardan con finales de
línea LF (`.gitattributes`), porque Prisma calcula su checksum sobre el archivo. También se
pueden aplicar pegando cada `migration.sql` en el editor SQL del panel de Supabase.

Cada push a `main` y cada pull request ejecutan en GitHub Actions el formato, el lint, los
tipos, los tests y el build de `backend/` y `app/`, y las pruebas de `scripts/migracion/`.

## Despliegue

Vercel despliega desde `main`, en dos proyectos del mismo equipo:

| Proyecto          | Carpeta    | URL                                        | Qué sirve                                 |
| ----------------- | ---------- | ------------------------------------------ | ----------------------------------------- |
| `personal-os-api` | `backend/` | https://personal-os-api-mu.vercel.app      | La API: una sola función, `api/index.mjs` |
| `personal-os`     | `app/`     | https://personal-os-kappa-orpin.vercel.app | La web estática (pendiente de desplegar)  |

- La API corre en la región `iad1`, la misma que la base (`us-east-1`), y usa
  `DATABASE_URL` con el **pooler en modo transacción** (puerto 6543).
- Un cron diario de Vercel llama a `GET /api/v1/health/ready`, que hace `SELECT 1` y evita que
  Supabase pause el proyecto por inactividad.
- Las variables de cada proyecto se cargan en el panel de Vercel; las de la app (`VITE_*`) son
  públicas y se incrustan al compilar.

Detalles de operación, backups y rotación de claves en
[`docs/runbook.md`](./docs/runbook.md).

## Android

La app de Android es la misma interfaz de `app/` empaquetada con Capacitor
(`com.omercado.personalos`). Hay dos caminos:

- **APK de depuración en GitHub:** pestaña **Actions → APK → Run workflow**
  (`.github/workflows/apk.yml`). El APK queda en el artefacto `personal-os-apk`.
- **APK firmado para uso diario:** se genera en local con un keystore propio que nunca entra al
  repositorio.

Los pasos completos están en [`app/LEEME-android.md`](./app/LEEME-android.md).

## API

Todas las rutas cuelgan de `/api/v1`, devuelven JSON con la forma `{ data, meta? }` y, salvo
`health`, exigen un token de Supabase Auth (`Authorization: Bearer …`). Los IDs se devuelven
como texto.

| Recurso      | Rutas                                                                     |
| ------------ | ------------------------------------------------------------------------- |
| Salud        | `GET /health`, `GET /health/ready` (comprueba la base)                    |
| Usuario      | `GET /me`                                                                 |
| Conocimiento | `GET/POST /knowledge`, `GET/PUT/DELETE /knowledge/:id`, `GET /tags`       |
| Proyectos    | `GET/POST /projects`, `GET/PUT/DELETE /projects/:id`                      |
| Tareas       | `GET/POST /tasks`, `GET/PUT/DELETE /tasks/:id`, `PATCH /tasks/:id/toggle` |
| Búsqueda     | `GET /search?q=&type=all\|knowledge\|projects\|tasks&page=&pageSize=`     |
| Hoy          | `GET /dashboard`, `GET /dashboard/metrics?tz=`                            |

`GET /dashboard/metrics?tz=America/Bogota` devuelve los totales, los gráficos de «Tu
actividad», las tareas de hoy y vencidas, y el bloque `anillos` con el progreso del día por
módulo (cada `valor` va de 0 a 1):

```json
{
  "data": {
    "tasksDueToday": 2,
    "tasksOverdue": 1,
    "anillos": {
      "tareas": { "valor": 0.4, "completadas": 2, "total": 5 },
      "proyectos": { "valor": 0.5, "completadas": 3, "total": 6 },
      "conocimiento": { "valor": 0.2857, "dias": 2 }
    }
  }
}
```

- **Tareas:** completadas hoy ÷ (pendientes de hoy + vencidas + completadas hoy). Sin tareas,
  el anillo queda lleno.
- **Proyectos:** de las tareas de proyectos en progreso, completadas ÷ total. Sin tareas,
  vacío.
- **Conocimiento:** días de los últimos 7 con al menos una nota creada o editada ÷ 7.

El día se calcula en la zona horaria `tz` del dispositivo. La API aplica límite de peticiones
(en memoria, por instancia de la función) y cabeceras de seguridad.

## Agregar un módulo

La navegación, «Más», la columna lateral, «Hoy» y los filtros de la búsqueda se arman a partir
de una sola lista, `MODULOS`, en `app/src/modulos/registro.ts`. Para sumar un apartado (por
ejemplo, hábitos):

1. **Carpeta:** crea `app/src/modulos/<id>/` con sus pantallas. Todas sus rutas van bajo
   `/<id>` y llevan `name`.
2. **Ficha:** exporta en `app/src/modulos/<id>/ficha.ts` un `ModuloApp`
   (`app/src/modulos/tipos.ts`) con `id`, `nombre`, `color` (un token de «Órbita» o uno de
   `MODULO_COLORES_RESERVADOS`), `icono` y `rutas`. Opcionalmente:
   - `anillo`: su progreso del día para «Hoy» (de 0 a 1, con una etiqueta corta).
   - `tarjetaHoy`: el componente que aporta a «Hoy».
   - `busqueda`: el tipo que aporta a la búsqueda global.
   - `dosPaneles`: lista y detalle lado a lado en pantallas anchas.
3. **`MODULOS`:** suma la ficha a la lista de `registro.ts`. `validarRegistro` comprueba al
   arrancar que el `id` y las rutas son válidos y que no pisan a otro módulo.
4. **Si necesita datos:** en `backend/`, agrega el modelo en `prisma/schema.prisma` y una
   migración nueva (con RLS activo y sin políticas, como las demás), y sus endpoints siguiendo
   las capas `routes → controllers → services → repositories`. Si el anillo se calcula en el
   servidor, súmalo al bloque `anillos` de `/dashboard/metrics`.

No hace falta tocar la barra inferior, «Hoy» ni la búsqueda a mano.

## Licencia

[Apache License 2.0](./LICENSE).
