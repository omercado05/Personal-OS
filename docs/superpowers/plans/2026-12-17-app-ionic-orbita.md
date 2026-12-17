# Plan 2 — App Ionic + Vue 3 «Órbita» (web + Android) — Plan de implementación

> **Para agentes:** SUB-SKILL OBLIGATORIO: usar superpowers:subagent-driven-development o
> superpowers:executing-plans para ejecutar este plan tarea por tarea. Los pasos usan casillas
> (`- [ ]`) para el seguimiento. Las tareas indican de cuáles dependen: las que no dependen entre
> sí pueden ir en paralelo con subagentes, porque no tocan los mismos archivos.

**Objetivo:** reemplazar el frontend Next.js por una única app Ionic + Vue 3 + Capacitor, con la
identidad «Órbita». Se publica como web estática en Vercel y como APK de Android, sobre la API
del Plan 1. Al final, se retira todo lo de Docker y el frontend viejo.

**Arquitectura:**
- Hexagonal, igual que en la unidad 4: `dominio/`, `aplicacion/` (casos de uso y puertos),
  `infraestructura/` (adaptadores HTTP, Supabase Auth y Preferencias), `modulos/` (un directorio
  por módulo y el registro) y `ui/` (shell, tema, animaciones).
- La inyección se hace con `provide/inject`.
- Un **registro de módulos** arma el router, la barra inferior, «Más», la columna lateral,
  «Hoy» y los filtros de la búsqueda.

**Stack:**
- Ionic 8, Vue 3, TypeScript, Vite y Vue Router de Ionic.
- Capacitor, con los plugins App, Preferences, Status Bar y Splash Screen.
- `@supabase/supabase-js`, GSAP, Chart.js con `vue-chartjs`, y `@fontsource/unbounded` +
  `@fontsource/manrope`.
- Tests con Vitest, `@vue/test-utils` y jsdom.

Se usan las versiones estables actuales al instalar, que quedan fijadas en `app/package.json` y
`pnpm-lock.yaml`.

**Spec:** `docs/superpowers/specs/2026-12-17-personal-os-ionic-vercel-supabase-design.md`: las
secciones 7, 9 (app, APK y CI de la app) y 10.5–10.8, más la extensión de `/dashboard/metrics`
de la sección 7.5. Depende del **Plan 1** terminado: API en Vercel, Supabase Auth configurado y
datos ya migrados desde el `.sql.gz`. En este plan no se recargan datos.

**Referencia funcional:** el `frontend/` actual. Los textos, categorías, estados y prioridades se
toman de `frontend/lib/constants.ts`, y la agrupación por vencimiento y recencia de
`frontend/lib/timeline.ts`. El acceso a la API está en `frontend/lib/{api,tasks,projects,knowledge}.ts`
y los tipos de la API en `frontend/lib/types.ts`. **Referencia visual:**
`prototipos/prototipo-orbita.html`.

## Restricciones globales

- Comandos con `corepack pnpm` (pnpm no está instalado de forma global), dentro de `app/` o
  `backend/`.
- Node 24. La app es independiente: tiene su propio `package.json` y lockfile, igual que
  `backend/`.
- Solo Vercel y Supabase. La web de `app/` se publica como proyecto de Vercel `personal-os`
  (equipo `app-canciones`), con salida estática `dist/`.
- Variables de la app:
  - `VITE_API_URL`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`

  En el repositorio solo va `app/.env.example`.
- Android:
  - `appId` `com.omercado.personalos`, `appName` «Personal OS».
  - El keystore de release nunca entra al repositorio.
- Tokens «Órbita», como variables CSS en `app/src/ui/tema/tokens.css`:

  | Variable | Valor |
  | --- | --- |
  | `--noche` | `#070B1C` |
  | `--panel` | `#10173A` |
  | `--linea` | `#26306A` |
  | `--texto` | `#E6ECFF` |
  | `--tenue` | `#8D97C7` |
  | `--tareas` | `#FFB547` |
  | `--proyectos` | `#4DE3C1` |
  | `--notas` | `#8B7CFF` |
  | `--alerta` | `#FF5C7A` |

  Colores reservados para módulos futuros: `--modulo-4` `#FF7AC6`, `--modulo-5` `#5AB8FF`,
  `--modulo-6` `#C6F36B`. Todos con contraste AA sobre `--panel`.
- Tipografía: Unbounded (títulos y cifras) y Manrope (texto), incluidas en la app. Nada de
  Google Fonts en tiempo de ejecución.
- Modo oscuro únicamente.
- Objetivos táctiles de 44 px como mínimo, foco visible y contraste AA.
- Textos en español, en sentencia normal (no Título De Libro). Las categorías, estados y
  prioridades se copian tal cual de `frontend/lib/constants.ts`.
- La API no cambia sus contratos, salvo el bloque nuevo `anillos` en `/dashboard/metrics` (Tarea
  1). Todas las peticiones de tareas y métricas mandan `tz` con la zona horaria del dispositivo
  (`Intl.DateTimeFormat().resolvedOptions().timeZone`).
- Animaciones con GSAP. Preferencia `animaciones`, con los valores `"completas" | "suaves" | "minimas"`:
  - Por defecto: `completas` en web de escritorio y `suaves` en Android.
  - Si el sistema pide `prefers-reduced-motion: reduce`, se fuerza `minimas`.
- Comentarios en español que explican el porqué de lo no obvio. Commits con el formato
  `tipo(ámbito): descripción` en español, terminados con la línea `Co-Authored-By` que indique la
  sesión.
- `project/`, `prototipos/` y `docs/superpowers/` no se commitean (están en `.gitignore`).
- Acciones con efecto externo que requieren un «sí» del usuario en el chat: crear el proyecto de
  Vercel, cambiar variables en Vercel, hacer push y abrir el PR.

## Foco de revisión

1. **El token expira mientras la app está en segundo plano.** Al volver, la siguiente llamada a
   la API renueva la sesión una vez y reintenta. Si la renovación falla, la app manda al login
   con el aviso «Tu sesión expiró. Inicia sesión de nuevo.»; nunca deja una pantalla vacía. Test
   en la Tarea 4.
2. **Código de recuperación incorrecto o vencido.** Muestra «El código no es válido o ya venció.
   Pide uno nuevo.», no avanza al paso de clave nueva y ofrece «Reenviar código», con una espera
   de 60 s. Test en la Tarea 4.
3. **Zona horaria del dispositivo.** Una tarea que vence a las 23:30 hora local aparece en «Hoy»
   y no en «Próximas». El anillo de tareas cuenta según la zona que manda la app. Tests en las
   Tareas 1 y 7.
4. **Módulos fijados inválidos en Preferencias.** Si hay ids que ya no existen, más de 3 o
   repetidos, la barra muestra solo los válidos, sin repetir y como máximo 3, y completa con los
   de por defecto. Test en la Tarea 5.
5. **Botón «atrás» de Android.** En una pantalla de detalle o un formulario, vuelve a la
   anterior. En la raíz de «Hoy», sale de la app. En la raíz de otro módulo, va a «Hoy». Con un
   diálogo de confirmación abierto, lo cierra. Test en la Tarea 12.

## Grafo de dependencias

```text
Ola 0:  T1 (backend anillos)      T2 (proyecto app + tema + CI app)
Ola 1:  T3 (dominio, puertos, API)  ∥  T6 (motor de animaciones y piezas HUD)      [tras T2]
Ola 2:  T4 (auth y acceso)                                                          [tras T3]
Ola 3:  T5 (shell, registro de módulos, router, main)                               [tras T3, T4, T6]
Ola 4:  T7 Tareas ∥ T8 Proyectos ∥ T9 Conocimiento ∥ T10 Búsqueda y Cuenta ∥ T12 Android  [tras T5]
Ola 5:  T11 «Hoy»                                                    [tras T1, T6, T7, T8, T9]
Ola 6:  T13 despliegue web en Vercel                                 [tras T10, T11, T12]
Ola 7:  T14 corte final y limpieza                                   [tras T13]
```

Cada tarea de la Ola 4 escribe solo dentro de su carpeta (`app/src/modulos/<id>/`,
`app/src/aplicacion/<id>/`, `app/src/ui/busqueda/`, `app/src/ui/cuenta/`, `app/android/`). Los
archivos compartidos (registro, router, `main.ts`) los crea la Tarea 5 con los módulos ya
declarados como esqueleto.

---

### Tarea 1: Bloque `anillos` en `GET /dashboard/metrics` (backend)

Depende de: Plan 1 terminado. Puede ir en paralelo con T2–T10.

**Archivos:**
- Modificar:
  - `backend/src/repositories/search.repository.ts`, método `metrics`
  - `backend/src/services/search.service.ts`, tipo `DashboardMetricsDto`
  - `backend/src/repositories/search.repository.test.ts`
- Crear: `backend/src/repositories/anillos.ts` (funciones puras) y `backend/src/repositories/anillos.test.ts`

**Interfaces:**
- Consume: `resolveTimeZone`, `zonedMidnight`, `datePartsInTimeZone` y `formatDateInTimeZone`
  de `src/lib/timezone.ts` (existentes).
- Produce: `DashboardMetrics` agrega

  ```ts
  anillos: {
    tareas: { valor: number; completadas: number; total: number };
    proyectos: { valor: number; completadas: number; total: number };
    conocimiento: { valor: number; dias: number };
  }
  ```

  Funciones puras en `anillos.ts`:
  - `anilloTareas(c: { pendientesHoy: number; vencidas: number; completadasHoy: number }): { valor; completadas; total }`.
    `total = pendientesHoy + vencidas + completadasHoy`. Si `total === 0`, `valor = 1`; si no,
    `completadasHoy / total`.
  - `anilloProyectos(c: { completadas: number; total: number })`: con `total === 0`, `valor = 0`.
  - `anilloConocimiento(fechas: Date[], ahora: Date, timeZone?: string): { valor; dias }`.
    `dias` = días locales distintos, entre hoy y los 6 anteriores, en los que hay una fecha;
    `valor = dias / 7`.
- Datos que alimentan estas funciones (todo filtrado por `userId`):
  - **Pendientes de hoy:** tareas `PENDING` con `dueAt` dentro del día local.
  - **Vencidas:** tareas `PENDING` con `dueAt` anterior al inicio del día local.
  - **Completadas hoy:** tareas `COMPLETED` con `completedAt` dentro del día local.
  - **Proyectos:** tareas cuyo `project.status = "in_progress"`; total y las `COMPLETED`.
  - **Conocimiento:** `createdAt` y `updatedAt` de knowledge con `updatedAt >= inicio del día
    local - 6 días`.

- [ ] **Paso 1: Tests que fallan** en `anillos.test.ts`:
  - `anilloTareas({ pendientesHoy: 2, vencidas: 1, completadasHoy: 1 })` devuelve
    `{ valor: 0.25, completadas: 1, total: 4 }`.
  - `anilloTareas` con todo en 0 devuelve `valor` 1.
  - `anilloProyectos({ completadas: 0, total: 0 }).valor` es 0, y con `{ completadas: 3, total: 4 }`
    es 0.75.
  - `anilloConocimiento`:
    - Con fechas en 3 días distintos de los últimos 7, más una de hace 8 días: `{ dias: 3, valor: 3/7 }`.
    - Con `ahora = 2026-12-18T03:00:00Z`, `timeZone = "America/Bogota"` y una fecha
      `2026-12-17T23:30:00-05:00`, cuenta como «hoy» (17 de diciembre local).

  En `search.repository.test.ts`, agregar `it("incluye anillos calculados en la zona del cliente")`
  con mocks de `prisma.task.count` y `prisma.knowledgeEntry.findMany`, y comprobar
  `metrics.anillos.tareas.total`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/repositories/anillos.test.ts src/repositories/search.repository.test.ts`
    en `backend/`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar** las funciones puras y las consultas en `metrics`, dentro del mismo
  `Promise.all`.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(dashboard): anillos de tareas, proyectos y conocimiento`.

### Tarea 2: Proyecto `app/`, tema «Órbita» y CI de la app

Depende de: nada. Es la base de T3–T12.

**Archivos:**
- Crear:
  - `app/`: proyecto Ionic Vue con Vite y TypeScript, sin el código de ejemplo.
  - `app/vitest.config.ts`, `app/eslint.config.mjs` y `app/.prettierrc`, siguiendo el estilo de
    `backend/`.
  - `app/.env.example`
  - `app/src/ui/tema/tokens.css`, `app/src/ui/tema/ionic.css` y `app/src/ui/tema/fuentes.ts`
  - `app/src/ui/tema/tokens.test.ts`
- Modificar: `.github/workflows/ci.yml` (job `app`).

**Interfaces:**
- Produce:
  - Scripts de `app/package.json`: `dev`, `build` (`vue-tsc --noEmit && vite build`),
    `typecheck`, `lint`, `format`, `format:check` y `test`.
  - Las variables CSS de las restricciones globales.
  - `MODULO_COLORES_RESERVADOS: readonly string[]` en `ui/tema/colores.ts`, con los tres
    reservados.
  - `contraste(a: string, b: string): number` en `ui/tema/contraste.ts`: ratio WCAG entre dos
    colores hex.
  - `ionic.css` mapea `--ion-background-color`, `--ion-text-color`, `--ion-color-primary` y
    `--ion-font-family` a los tokens.

- [ ] **Paso 1: Crear el proyecto.**
  - Generar con la CLI de Ionic, plantilla `blank`, Vue y Vite (`corepack pnpm dlx @ionic/cli start app blank --type=vue --no-git --no-deps`).
    Si la CLI no está disponible, usar `corepack pnpm create vite app --template vue-ts` y luego
    `corepack pnpm add @ionic/vue @ionic/vue-router`.
  - Borrar las páginas y los assets de ejemplo.
  - `package.json` con `"engines": { "node": ">=24 <25" }` y `packageManager` igual al de
    `backend/`.

- [ ] **Paso 2: Test que falla.** En `tokens.test.ts`:
  - `it.each([["#E6ECFF"], ["#8D97C7"], ["#FFB547"], ["#4DE3C1"], ["#8B7CFF"], ["#FF5C7A"], ...MODULO_COLORES_RESERVADOS.map(c => [c])])`.
  - Para cada uno, `contraste(color, "#10173A")` debe ser al menos 4.5.

- [ ] **Paso 3: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/ui/tema` en `app/`.
  - Esperado: FAIL.

- [ ] **Paso 4: Implementar.**
  - `contraste`, `colores.ts`, `tokens.css`, `ionic.css`.
  - `fuentes.ts`, que importa `@fontsource/unbounded/400.css`, `/600.css`,
    `@fontsource/manrope/400.css`, `/500.css` y `/700.css`.
  - `app/.env.example` con las tres variables `VITE_*`, cada una con un comentario de dónde se
    obtiene.
  - Si un color reservado no llega a 4.5, se ajusta su valor hasta que llegue y se anota.

- [ ] **Paso 5: Job de CI `app`.** En `ci.yml`, un job igual al de `frontend`, pero con
  `working-directory: app` y `cache_dependency_path: app/pnpm-lock.yaml`, que ejecuta
  `format:check`, `lint`, `typecheck`, `test` y `build`. Las variables `VITE_*` van con valores de
  relleno.

- [ ] **Paso 6: Verificar.**
  - Ejecutar: `corepack pnpm format:check && corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build`
    en `app/`.
  - Esperado: PASS, y se genera `dist/index.html`.

- [ ] **Paso 7: Commit.** `feat(app): proyecto Ionic + Vue con el tema Órbita`.

### Tarea 3: Dominio, puertos y adaptador HTTP

Depende de: T2. En paralelo con T6.

**Archivos:**
- Crear:
  - `app/src/dominio/constantes.ts`: copia de `frontend/lib/constants.ts`, sin
    `TASK_PRIORITY_COLOR` ni los colores de estado.
  - `app/src/dominio/modelos.ts`: `NotaConocimiento`, `Proyecto`, `Tarea`, `Etiqueta`, `Usuario`
    y `MetricasDashboard` (incluido `anillos` de T1). Son los tipos de `frontend/lib/types.ts`
    con nombres en español y los mismos campos JSON.
  - `app/src/aplicacion/puertos.ts`
  - `app/src/infraestructura/api/cliente-http.ts` y `cliente-http.test.ts`
  - `app/src/infraestructura/api/{tareas,proyectos,conocimiento,busqueda,dashboard}.api.ts` y
    `app/src/infraestructura/api/apis.test.ts`
  - `app/src/infraestructura/zona-horaria.ts`

**Interfaces:**
- Produce, en `puertos.ts`:
  - `interface ProveedorSesion`:
    - `tokenAcceso(): Promise<string | null>`
    - `renovar(): Promise<boolean>`
    - `alExpirar(cb: () => void): () => void`
  - `interface AuthPuerto extends ProveedorSesion`:
    - `iniciarSesion(email, clave): Promise<void>`
    - `cerrarSesion(): Promise<void>`
    - `usuarioActual(): Promise<{ email: string } | null>`
    - `enviarCodigoRecuperacion(email): Promise<void>`
    - `verificarCodigo(email, codigo): Promise<void>`
    - `cambiarClave(nueva): Promise<void>`
  - `interface TareasPuerto`:
    - `listar(params: ParamsTareas): Promise<Lista<Tarea>>`
    - `obtener(id)`, `crear(entrada)`, `actualizar(id, entrada)`
    - `alternar(id): Promise<Tarea>`
    - `borrar(id): Promise<void>`
  - `interface ProyectosPuerto` y `interface ConocimientoPuerto`: la misma forma. Conocimiento
    agrega `etiquetas(): Promise<Etiqueta[]>`.
  - `interface BusquedaPuerto`: `buscar({ q, type, page, pageSize }): Promise<Lista<ResultadoBusqueda>>`.
  - `interface DashboardPuerto`:
    - `resumen(): Promise<ResumenDashboard>`
    - `metricas(): Promise<MetricasDashboard>`
  - Los tipos `ParamsTareas` y similares copian los campos de `TaskListParams`, `TaskInput`,
    etc. de `frontend/lib/*.ts`. `Lista<T> = { items: T[]; meta: ListMeta }`.
- En `cliente-http.ts`: `crearClienteHttp(baseUrl: string, sesion: ProveedorSesion, fetchFn = fetch)`
  devuelve `<T>(ruta: string, init?: RequestInit) => Promise<T>`, y define `class ErrorApi extends Error { status; code }`.
  Comportamiento:
  - Agrega `Authorization: Bearer` cuando hay token, y `Content-Type: application/json` solo si
    hay body.
  - Desempaqueta `{ data, meta }`.
  - Si la respuesta es 401, llama a `sesion.renovar()` **una vez** y reintenta. Si vuelve a
    fallar o la renovación devuelve `false`, lanza `ErrorApi(401, "SESION_EXPIRADA")`.
  - Un 204 devuelve `null`.
- `zonaHoraria(): string | undefined`.
- Las `*.api.ts` implementan sus puertos sobre el cliente HTTP, con las mismas rutas y query que
  `frontend/lib/*.ts`, y siempre agregan `tz` en tareas y métricas.

- [ ] **Paso 1: Tests que fallan.** En `cliente-http.test.ts`, con `fetchFn` simulado:
  - `it("añade el Bearer y desempaqueta data/meta")`.
  - `it("ante 401 renueva una vez y reintenta con el token nuevo")`: el primer fetch devuelve 401,
    `renovar` devuelve true y el segundo fetch lleva el token nuevo.
  - `it("si la renovación falla lanza ErrorApi SESION_EXPIRADA sin reintentar dos veces")`.
  - `it("traduce el envelope de error { error: { code, message } } a ErrorApi")`.
  - `it("204 devuelve null")`.

  En `apis.test.ts`: `tareasApi.listar({ groupByDay: true })` llama a una ruta que contiene
  `tz=` y `groupByDay=true`. `conocimientoApi.crear` hace `POST /api/v1/knowledge` con el body en
  JSON.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/infraestructura`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar** según las interfaces. El formato del envelope de error se toma de
  `backend/src/middleware/error-handler.ts`.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): dominio, puertos y cliente de la API`.

### Tarea 4: Autenticación con Supabase y pantallas de acceso

Depende de: T3.

**Archivos:**
- Crear:
  - `app/src/infraestructura/auth/auth-supabase.ts` y su test
  - `app/src/infraestructura/almacen-preferencias.ts`
  - `app/src/aplicacion/acceso/recuperar-clave.ts` y su test
  - `app/src/ui/acceso/{LoginPagina,RecuperarPagina}.vue` y `app/src/ui/acceso/rutas.ts`
  - `app/src/ui/acceso/guardia.ts` y su test
  - `app/src/ui/acceso/RecuperarPagina.test.ts`

**Interfaces:**
- Consume: `AuthPuerto` y `ProveedorSesion` (T3).
- Produce:
  - `crearAuthSupabase(url: string, clavePublicable: string, almacen: AlmacenClaveValor): AuthPuerto`.
    Usa `createClient` con `auth: { storage: almacen, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }`.
    - `enviarCodigoRecuperacion` → `auth.resetPasswordForEmail(email)`.
    - `verificarCodigo` → `auth.verifyOtp({ email, token, type: "recovery" })`.
    - `cambiarClave` → `auth.updateUser({ password })`.
    - `alExpirar` se dispara con el evento `SIGNED_OUT` o cuando falla un refresco.
  - `almacenPreferencias: AlmacenClaveValor` (`getItem`, `setItem` y `removeItem` sobre
    `@capacitor/preferences`, que en web usa `localStorage`).
  - `class FlujoRecuperacion`, con estado
    `paso: "correo" | "codigo" | "clave" | "listo"`, `error: string | null` y
    `reenviarEn: number` (segundos). Métodos:
    - `enviar(email)`
    - `verificar(codigo)`: exige 6 dígitos y con un error de Supabase pone el mensaje del Foco 2
      sin cambiar de paso.
    - `guardar(clave, repetir)`: mínimo 8 caracteres e iguales; si no, «Las claves no
      coinciden.» o «Usa al menos 8 caracteres.».
    - `reenviar()`: solo cuando `reenviarEn === 0`, con una espera de 60 s.
  - `crearGuardiaSesion(auth: AuthPuerto): NavigationGuard`: sin sesión redirige a
    `/acceso?volver=<ruta>`. Con sesión, `/acceso` redirige a `/hoy`.
  - `rutasAcceso: RouteRecordRaw[]` (`/acceso`, `/acceso/recuperar`), con `meta.publica = true`.
  - Textos de la UI:
    - «Iniciar sesión», «Correo», «Clave», «¿Olvidaste tu clave?»
    - «Enviar código», «Código de 6 dígitos», «Verificar», «Clave nueva», «Repetir clave»,
      «Guardar y entrar», «Reenviar código»
    - Error de login: «Correo o clave incorrectos.»
    - Al recibir `SESION_EXPIRADA`: «Tu sesión expiró. Inicia sesión de nuevo.»

- [ ] **Paso 1: Tests que fallan.**
  - `recuperar-clave.test.ts` (con un `AuthPuerto` falso):
    - `it("avanza correo → código → clave → listo")`.
    - `it("código incorrecto: muestra el error y sigue en el paso código")`.
    - `it("rechaza códigos que no son 6 dígitos sin llamar a Supabase")`.
    - `it("no permite reenviar antes de 60 s")`, con `vi.useFakeTimers`.
    - `it("valida claves distintas y cortas")`.
  - `guardia.test.ts`: sin sesión, `/tareas` va a `/acceso?volver=%2Ftareas`; con sesión,
    `/acceso` va a `/hoy`; las rutas con `meta.publica` pasan.
  - `auth-supabase.test.ts`, con `@supabase/supabase-js` simulado: `verificarCodigo` llama a
    `verifyOtp` con `type: "recovery"`, y `tokenAcceso` devuelve `session.access_token`.
  - `RecuperarPagina.test.ts`: al montarla con `@vue/test-utils`, muestra el campo «Correo» y,
    tras `enviar`, el campo «Código de 6 dígitos».

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/aplicacion/acceso src/ui/acceso src/infraestructura/auth`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar** según las interfaces. Las páginas usan los componentes de Ionic y
  el tema «Órbita»: un panel de vidrio centrado y el título en Unbounded. No llevan animaciones
  propias; la entrada la aporta el shell de T5.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): login y recuperación de clave con código`.

### Tarea 5: Shell, registro de módulos, router y arranque

Depende de: T3, T4 y T6.

**Archivos:**
- Crear:
  - `app/src/modulos/tipos.ts`, `app/src/modulos/registro.ts` y `app/src/modulos/registro.test.ts`
  - Esqueletos `app/src/modulos/{tareas,proyectos,conocimiento}/ficha.ts`, cada uno con una
    página vacía `Pagina.vue`. T7–T9 los reemplazan.
  - `app/src/ui/shell/{BarraInferior,ColumnaLateral,ShellApp}.vue`
  - `app/src/ui/shell/modulos-fijados.ts` y su test
  - `app/src/ui/mas/MasPagina.vue`
  - `app/src/ui/hoy/HoyPagina.vue` (provisional; T11 lo reemplaza)
  - `app/src/router.ts`, `app/src/main.ts`, `app/src/App.vue`
  - `app/src/dependencias.ts`: las claves de `provide/inject` y la función `crearDependencias()`.

**Interfaces:**
- Consume: los puertos y las APIs (T3); `crearAuthSupabase`, `crearGuardiaSesion` y
  `rutasAcceso` (T4); `TransicionPortal` y `FondoEstelar` (T6).
- Produce:

  ```ts
  // app/src/modulos/tipos.ts
  export interface ContextoHoy { metricas: MetricasDashboard; deps: Dependencias }
  export interface ValorAnillo { valor: number; etiqueta: string }
  export interface ModuloApp {
    id: string; nombre: string; color: string; icono: string;
    rutas: RouteRecordRaw[];            // con path bajo /<id>
    anillo?: (ctx: ContextoHoy) => ValorAnillo | Promise<ValorAnillo>;
    tarjetaHoy?: Component;
    busqueda?: { tipo: "knowledge" | "projects" | "tasks"; etiqueta: string };
  }
  ```

  - `MODULOS: readonly ModuloApp[]` en `registro.ts`, en el orden tareas, proyectos,
    conocimiento.
  - `validarRegistro(modulos): void`: lanza si hay ids repetidos o una ruta fuera de `/<id>`.
  - `resolverFijados(guardados: unknown, modulos, porDefecto = ["tareas", "proyectos", "conocimiento"]): string[]`:
    filtra los ids desconocidos, quita repetidos, corta en 3 y completa con los de por defecto.
  - `useModulosFijados()`: lee y guarda en Preferencias con la clave `"modulos-fijados"`.
    `fijar(id)` reemplaza al último fijado si ya hay 3.
  - `crearRouter(modulos, guardia)`:
    - Rutas `/` → `/hoy`, `/hoy`, `/mas`, `...rutasAcceso` y las rutas de cada módulo.
    - Más adelante, `/buscar` y `/cuenta` (T10, que se registran en `rutasExtra` desde
      `router.ts`; T5 deja vacío `app/src/ui/rutas-extra.ts` exportando `RUTAS_EXTRA: RouteRecordRaw[] = []`).
  - `ShellApp`:
    - Menos de 992 px: `ion-tabs` con `BarraInferior` («Hoy», los 3 fijados y «Más»).
    - Desde 992 px: `ColumnaLateral` con «Hoy», todos los módulos, «Buscar» y «Cuenta».
    - El indicador de la barra toma el color del módulo activo.
    - Envuelve el contenido con `TransicionPortal` (T6).
  - `MasPagina`: una cuadrícula con todos los módulos, con su color y su conteo. Mantener
    presionado 500 ms llama a `fijar(id)` y muestra el aviso «Fijado en la barra».

- [ ] **Paso 1: Tests que fallan.**
  - `modulos-fijados.test.ts`:
    - `resolverFijados(["x", "tareas", "tareas", "proyectos", "conocimiento", "otro"], MODULOS)`
      devuelve `["tareas", "proyectos", "conocimiento"]`.
    - `resolverFijados("basura", MODULOS)` devuelve los de por defecto.
    - `resolverFijados(["conocimiento"], MODULOS)` devuelve
      `["conocimiento", "tareas", "proyectos"]`.
  - `registro.test.ts`:
    - `validarRegistro` lanza con ids repetidos y con una ruta `/otra` en el módulo `tareas`.
    - `MODULOS` pasa la validación.
    - `crearRouter(MODULOS, guardia).hasRoute` existe para cada ruta declarada.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/modulos src/ui/shell`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.**
  - `main.ts` crea `IonicVue` con `{ mode: "md" }`, importa `fuentes.ts`, `tokens.css` e
    `ionic.css`, llama a `crearDependencias()` con las variables `VITE_*` y hace
    `provide`.
  - Cuando `auth.alExpirar` se dispara, se navega a `/acceso` con el aviso de sesión expirada.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test && corepack pnpm build`.
  - Con `corepack pnpm dev` y la API del Plan 1:
    - Login → «Hoy» provisional.
    - La barra inferior navega a los tres esqueletos y a «Más».
    - Con el ancho en 1200 px aparece la columna lateral.

- [ ] **Paso 5: Commit.** `feat(app): shell, registro de módulos y navegación`.

### Tarea 6: Motor de animaciones y piezas HUD

Depende de: T2. En paralelo con T3 y T4.

**Archivos:**
- Crear:
  - `app/src/ui/animacion/preferencia.ts` y su test
  - `app/src/ui/animacion/gsap.ts`
  - `app/src/ui/animacion/{FondoEstelar,TransicionPortal,NucleoHud,ContadorAnimado,Chispas,CasillaTarea}.vue`
  - `app/src/ui/animacion/NucleoHud.test.ts`
  - `app/src/ui/animacion/ciclo-app.ts`

**Interfaces:**
- Produce:
  - `type NivelAnimacion = "completas" | "suaves" | "minimas"`.
  - `nivelPorDefecto(plataforma: "web" | "android", reduceMovimiento: boolean): NivelAnimacion`.
  - `useAnimaciones(): { nivel: Ref<NivelAnimacion>; elegir(n): Promise<void> }`: persiste en
    Preferencias con la clave `"animaciones"`. La reducción de movimiento del sistema siempre
    gana.
  - `<NucleoHud :anillos="{ id: string; color: string; valor: number; etiqueta: string }[]" :centro="number" />`:
    - Un anillo por elemento, del exterior al interior, con radio `100 - 20*i` en un viewBox de
      250, como en el prototipo.
    - El anillo de marcas gira (solo en `completas`).
    - Al cambiar `valor`, el trazo anima `strokeDashoffset`: 1,1 s en `completas`, 0,4 s en
      `suaves` e inmediato en `minimas`.
    - Escala a más de 3 anillos reduciendo el grosor.
  - `<ContadorAnimado :valor="number" sufijo="%" />`: cuenta en 0,9 s con desaceleración cúbica.
    En `minimas` muestra el valor directo.
  - `<Chispas ref>` con un método `disparar(x, y, color)`: 14 partículas, solo en `completas` y
    `suaves`.
  - `<CasillaTarea :hecha :color @alternar />`: trazo de la marca y llamada a las chispas al
    completar.
  - `<TransicionPortal>`: wrapper de `router-view`. Recibe el color del módulo destino y el punto
    de origen (el centro del botón tocado, que expone el shell). Hace un círculo `clip-path` de
    0,38 s, luego cambia el contenido y los hijos entran escalonados (0,55 s, 0,05 s entre
    cada uno).
    - En `suaves`: sin desenfoque.
    - En `minimas`: fundido de 0,15 s.
  - `<FondoEstelar>`: un canvas con 140 estrellas y paralaje vertical, más la rejilla en
    perspectiva. Solo se monta en `completas`, y se pausa con `App.addListener("pause")` y
    `document.visibilitychange`.

- [ ] **Paso 1: Tests que fallan.**
  - `preferencia.test.ts`:
    - `nivelPorDefecto("web", false) === "completas"`.
    - `nivelPorDefecto("android", false) === "suaves"`.
    - `nivelPorDefecto("android", true) === "minimas"`.
    - `elegir("completas")` con reducción de movimiento activa deja `nivel` en `"minimas"`.
  - `NucleoHud.test.ts`:
    - Con 3 anillos renderiza 3 `circle.anillo`.
    - El `stroke-dashoffset` final del anillo de radio 100 con `valor` 0.25 es `2π·100·0.75`
      (±0.5), en nivel `minimas` para que no haya animación.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/ui/animacion`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.**
  - Partir del prototipo, cambiando las animaciones CSS y de Web Animations por GSAP en
    `gsap.ts`.
  - Matar los tweens en `onBeforeUnmount`.
  - Usar solo `transform`, `opacity`, `clip-path` y `stroke-dashoffset`.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): animaciones Órbita con niveles de intensidad`.

### Tarea 7: Módulo Tareas

Depende de: T5. En paralelo con T8, T9, T10 y T12. Escribe solo en `app/src/modulos/tareas/` y
`app/src/aplicacion/tareas/`.

**Archivos:**
- Crear:
  - `app/src/aplicacion/tareas/agrupar.ts` y su test (porta `groupTasksByDue` y `DUE_GROUPS` de
    `frontend/lib/timeline.ts`)
  - `app/src/aplicacion/tareas/semana.ts` y su test
  - `app/src/modulos/tareas/{ficha.ts,ListaPagina.vue,DetallePagina.vue,FormularioPagina.vue,TiraSemanal.vue,TarjetaHoy.vue}`
- Modificar: `app/src/modulos/tareas/ficha.ts` (reemplaza el esqueleto).

**Interfaces:**
- Consume: `TareasPuerto`, `ProyectosPuerto` (para el selector de proyecto), `CasillaTarea` y
  `Chispas` (T6), `ModuloApp` (T5).
- Produce:
  - `agruparPorVencimiento(tareas: Tarea[], ahora?: Date): GrupoLinea<"overdue" | "today" | "upcoming" | "none" | "past", Tarea>[]`,
    con las etiquetas «Vencidas», «Hoy», «Próximas», «Sin fecha» y «Anteriores».
  - `diasDeSemana(ahora: Date): { fecha: string; etiqueta: string; esHoy: boolean }[]`: de lunes a
    domingo de la semana actual, con etiquetas «lun», «mar», etc.
  - La ficha de tareas: `id "tareas"`, `nombre "Tareas"`, `color "var(--tareas)"`, icono
    `checkbox` de Ionicons.
    - Rutas `/tareas`, `/tareas/nueva`, `/tareas/:id` y `/tareas/:id/editar`.
    - `anillo: ({ metricas }) => ({ valor: metricas.anillos.tareas.valor, etiqueta: "Tareas" })`.
    - `tarjetaHoy: TarjetaHoy`, que lista las de hoy y las vencidas (`dueToday` / `overdue`) con
      `CasillaTarea`.
    - `busqueda: { tipo: "tasks", etiqueta: "Tareas" }`.
  - Pantallas:
    - **Lista:** la tira semanal arriba; tocar un día filtra con `from` / `to` y volver a tocarlo
      quita el filtro. Debajo, los grupos con sus cabeceras. Filtro por prioridad. «Nueva
      tarea». Al deslizar el ítem, «Borrar» con confirmación.
    - **Detalle:** título, descripción respetando saltos de línea, prioridad, vencimiento y
      proyecto vinculado (enlace). Acciones «Editar», «Borrar» y la casilla.
    - **Formulario:** título (obligatorio), descripción, prioridad, fecha y hora de vencimiento
      y proyecto. Se reutilizan `isoToLocalInput` / `localInputToIso` portados de
      `frontend/lib/tasks.ts` en `aplicacion/tareas/fechas.ts`.

- [ ] **Paso 1: Tests que fallan.**
  - `agrupar.test.ts`:
    - Con `ahora = 2026-12-17T12:00` local, una tarea pendiente que vence `2026-12-17T23:30`
      local cae en «Hoy».
    - Una del día anterior, pendiente, cae en «Vencidas».
    - Una completada del pasado cae en «Anteriores».
    - Los grupos vacíos se omiten.
  - `semana.test.ts`: `diasDeSemana(new Date(2026, 11, 17))` devuelve 7 días, el primero
    `2026-12-15` («lun») y el miércoles 17 con `esHoy` en true.
  - Un test de `ListaPagina` con `TareasPuerto` falso: al tocar la casilla de una tarea pendiente
    se llama a `alternar(id)` y el ítem pasa a «hecha».

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/aplicacion/tareas src/modulos/tareas`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar** según las interfaces. Los estados vacíos y de error siguen el tono
  de la app actual: «Sin tareas para hoy.» y «No se pudieron cargar las tareas. Reintentar.».

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): módulo de tareas`.

### Tarea 8: Módulo Proyectos

Depende de: T5. En paralelo con T7, T9, T10 y T12. Escribe solo en `app/src/modulos/proyectos/` y
`app/src/aplicacion/proyectos/`.

**Archivos:**
- Crear: `app/src/aplicacion/proyectos/{formulario.ts,formulario.test.ts}` y
  `app/src/modulos/proyectos/{ficha.ts,ListaPagina.vue,DetallePagina.vue,FormularioPagina.vue,TarjetaHoy.vue}`.

**Interfaces:**
- Consume: `ProyectosPuerto`, `TareasPuerto` (tareas del proyecto, con `projectId`) y
  `ModuloApp`.
- Produce:
  - `parsearTecnologias(texto: string): string[]` (porta `parseCommaList`): minúsculas, sin
    vacíos ni repetidos.
  - `validarProyecto(entrada): Record<string, string>`: nombre obligatorio, URLs válidas o
    vacías, con el mensaje «Introduce una URL válida (https://…)».
  - Ficha:
    - `id "proyectos"`, `nombre "Proyectos"`, `color "var(--proyectos)"`.
    - Rutas `/proyectos`, `/proyectos/nuevo`, `/proyectos/:id` y `/proyectos/:id/editar`.
    - `anillo` desde `metricas.anillos.proyectos`.
    - `tarjetaHoy`: el proyecto `in_progress` más recientemente actualizado, con una barra con
      `anillos.proyectos.completadas / total`.
    - `busqueda: { tipo: "projects", etiqueta: "Proyectos" }`.
  - **Lista:** con filtro por estado mediante chips con `PROJECT_STATUS_LABELS`.
  - **Detalle:** descripción, URL, repositorio, tecnologías como chips y sus tareas.

- [ ] **Paso 1: Tests que fallan.**
  - `parsearTecnologias(" Vue, vue ,TS,, ")` devuelve `["vue", "ts"]`.
  - `validarProyecto({ name: "", url: "nota" })` devuelve errores en `name` y en `url`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/aplicacion/proyectos`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.**

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): módulo de proyectos`.

### Tarea 9: Módulo Conocimiento

Depende de: T5. En paralelo con T7, T8, T10 y T12. Escribe solo en
`app/src/modulos/conocimiento/` y `app/src/aplicacion/conocimiento/`.

**Archivos:**
- Crear: `app/src/aplicacion/conocimiento/{recencia.ts,recencia.test.ts}` (porta `groupByRecency`)
  y `app/src/modulos/conocimiento/{ficha.ts,ListaPagina.vue,DetallePagina.vue,FormularioPagina.vue,TarjetaHoy.vue}`.

**Interfaces:**
- Consume: `ConocimientoPuerto` y `ModuloApp`.
- Produce:
  - `agruparPorRecencia<T>(items, fecha, ahora?)`, con los grupos «Hoy», «Esta semana», «Este
    mes» y «Antes» (la semana empieza el lunes).
  - Ficha:
    - `id "conocimiento"`, `nombre "Conocimiento"`, `color "var(--notas)"`.
    - Rutas `/conocimiento`, `/conocimiento/nueva`, `/conocimiento/:id` y
      `/conocimiento/:id/editar`.
    - `anillo` desde `metricas.anillos.conocimiento`.
    - `tarjetaHoy`: la última nota editada.
    - `busqueda: { tipo: "knowledge", etiqueta: "Conocimiento" }`.
  - **Lista:** filtros por categoría (chips con `KNOWLEDGE_CATEGORY_LABELS`), etiqueta (selector
    con `etiquetas()`) y texto, con debounce de 300 ms. Agrupada por recencia.
  - **Detalle:** el contenido con `white-space: pre-wrap`.
  - **Formulario:** título, categoría, contenido y etiquetas separadas por coma.

- [ ] **Paso 1: Test que falla.** `recencia.test.ts`: con `ahora` miércoles 2026-12-17, una
  fecha del lunes 15 cae en «Esta semana», una del 1 de diciembre en «Este mes» y una de noviembre
  en «Antes».

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/aplicacion/conocimiento`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.**

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): módulo de conocimiento`.

### Tarea 10: Búsqueda global y Cuenta

Depende de: T5. En paralelo con T7–T9 y T12. Escribe en `app/src/ui/busqueda/`,
`app/src/ui/cuenta/` y `app/src/ui/rutas-extra.ts`.

**Archivos:**
- Crear:
  - `app/src/ui/busqueda/{BuscarPagina.vue,filtros.ts,filtros.test.ts}`
  - `app/src/ui/cuenta/CuentaPagina.vue`
- Modificar: `app/src/ui/rutas-extra.ts`.

**Interfaces:**
- Consume: `BusquedaPuerto`, `AuthPuerto`, `MODULOS` y `useAnimaciones`.
- Produce:
  - `filtrosDeBusqueda(modulos): { tipo: "all" | string; etiqueta: string }[]`: «Todo» más un
    filtro por cada módulo con `busqueda`, en el orden del registro.
  - `RUTAS_EXTRA`: `/buscar` y `/cuenta`.
  - **Búsqueda:**
    - Un campo con debounce de 300 ms; solo busca desde 2 caracteres.
    - Chips de filtro y resultados con el color del módulo de cada tipo.
    - Paginación con «Cargar más».
    - Tocar un resultado lleva a su detalle.
    - El acceso es desde la cabecera de «Hoy» y desde la columna lateral.
  - **Cuenta:**
    - Muestra el correo.
    - «Cambiar clave», que reutiliza el paso «clave» del `FlujoRecuperacion` con la sesión
      actual.
    - Selector «Animaciones: completas / suaves / mínimas».
    - «Cerrar sesión».

- [ ] **Paso 1: Test que falla.** Con un registro falso de 4 módulos, donde uno no tiene
  `busqueda`, `filtrosDeBusqueda` devuelve 4 filtros y el primero es `{ tipo: "all", etiqueta: "Todo" }`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/ui/busqueda`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.**

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test`.
  - Esperado: PASS.

- [ ] **Paso 5: Commit.** `feat(app): búsqueda global y cuenta`.

### Tarea 11: Pantalla «Hoy»

Depende de: T1, T6, T7, T8 y T9.

**Archivos:**
- Crear:
  - `app/src/aplicacion/hoy/armar-hoy.ts` y su test
  - `app/src/ui/hoy/{HoyPagina.vue,TuActividad.vue}`
  - `app/src/ui/hoy/graficos.ts`

**Interfaces:**
- Consume: `MODULOS`, `DashboardPuerto`, `NucleoHud`, `ContadorAnimado` y `ModuloApp.tarjetaHoy`.
- Produce:
  - `armarAnillos(modulos, ctx): Promise<{ id; color; valor; etiqueta }[]>`: solo de los módulos
    con `anillo`, en el orden del registro.
  - `promedioCentro(anillos): number`: la media de `valor` × 100, redondeada; con 0 anillos, 0.
  - `HoyPagina`:
    - Cabecera con la fecha local («miércoles 17 de diciembre», con
      `Intl.DateTimeFormat("es")`), el título «Hoy» y los accesos a «Buscar» y «Cuenta».
    - `NucleoHud` con el `ContadorAnimado` al centro y la etiqueta «de tu día».
    - La leyenda.
    - Las `tarjetaHoy` de cada módulo, en el orden del registro.
    - `TuActividad`: entradas por categoría (barras), proyectos por estado (dona) y actividad
      de los últimos 6 meses (líneas), con Chart.js y los colores de los tokens.
    - Pull-to-refresh recarga las métricas.
    - Al completar una tarea en `TarjetaHoy` se emite el evento `hoy:refrescar`, y la página
      vuelve a pedir las métricas, así que el anillo avanza.

- [ ] **Paso 1: Tests que fallan.** En `armar-hoy.test.ts`, con un registro falso de 4 módulos:
  - Uno sin `anillo` y otro con `anillo` asíncrono que devuelve 0.5: `armarAnillos` devuelve 3, en
    orden.
  - `promedioCentro([0.25, 0.5, 1])` devuelve 58, y `promedioCentro([])` devuelve 0.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/aplicacion/hoy`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.** `graficos.ts` registra solo los controladores de Chart.js que se
  usan, para no inflar el bundle.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm typecheck && corepack pnpm test && corepack pnpm build`.
  - Con `corepack pnpm dev`:
    - Los anillos se dibujan y el contador sube.
    - Al marcar una tarea en la tarjeta aparecen las chispas y el anillo avanza.
    - Con «mínimas» no hay movimiento.

- [ ] **Paso 5: Commit.** `feat(app): pantalla Hoy con núcleo HUD`.

### Tarea 12: Android con Capacitor y workflow del APK

Depende de: T5. En paralelo con T7–T10. Escribe en `app/capacitor.config.ts`, `app/android/`,
`app/src/ui/shell/boton-atras.ts` (archivo nuevo, que el shell importa con una sola línea en
`main.ts`) y `.github/workflows/apk.yml`.

**Archivos:**
- Crear:
  - `app/capacitor.config.ts`
  - `app/android/`, generado con `cap add android`
  - `app/src/ui/shell/boton-atras.ts` y su test
  - `.github/workflows/apk.yml`
  - `app/LEEME-android.md`
- Modificar: `app/src/main.ts` (una línea: `registrarBotonAtras(router)`).

**Interfaces:**
- Produce:
  - `capacitor.config.ts`:
    - `{ appId: "com.omercado.personalos", appName: "Personal OS", webDir: "dist", android: { allowMixedContent: false } }`.
    - Splash con fondo `#070B1C`.
    - Barra de estado con estilo oscuro y fondo `#070B1C`.
  - `decidirAtras(estado: { ruta: string; puedeVolver: boolean; dialogoAbierto: boolean; raices: string[] }): "cerrar-dialogo" | "volver" | "ir-a-hoy" | "salir"`.
    - Raíces: `/hoy`, `/mas`, `/buscar`, `/cuenta` y la ruta base de cada módulo.
  - `registrarBotonAtras(router)`: usa `App.addListener("backButton")` y `decidirAtras`.

- [ ] **Paso 1: Test que falla** (`boton-atras.test.ts`):
  - Con un diálogo abierto, devuelve `"cerrar-dialogo"`.
  - `/tareas/5` con `puedeVolver` devuelve `"volver"`.
  - `/tareas` devuelve `"ir-a-hoy"`.
  - `/hoy` devuelve `"salir"`.

- [ ] **Paso 2: Comprobar que falla.**
  - Ejecutar: `corepack pnpm vitest run src/ui/shell/boton-atras.test.ts`.
  - Esperado: FAIL.

- [ ] **Paso 3: Implementar.**
  - Instalar `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/app`,
    `@capacitor/preferences`, `@capacitor/status-bar` y `@capacitor/splash-screen`.
  - Ejecutar `corepack pnpm build && corepack pnpm exec cap add android && corepack pnpm exec cap sync`.
  - Generar los íconos con el color `--notas` sobre `--noche`, con `@capacitor/assets` desde
    `app/recursos/icono.svg`.
  - `apk.yml` (`workflow_dispatch`): Node 24, pnpm, Java 21, build web, `cap sync android`,
    `./gradlew assembleDebug` y sube `app-debug.apk` como artefacto `personal-os-apk`.
  - `LEEME-android.md` explica cómo generar el APK firmado en local con un keystore propio, que
    queda fuera del repositorio, y cómo instalarlo en el teléfono.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm test`. Esperado: PASS.
  - Si hay Android SDK en el equipo: `cd android && ./gradlew assembleDebug` termina en «BUILD
    SUCCESSFUL».
  - Si no, se verifica ejecutando el workflow `apk.yml` en la rama, con autorización del usuario.

- [ ] **Paso 5: Commit.** `feat(android): app con Capacitor y APK en CI`.

### Tarea 13: Web en Vercel y prueba integral

Depende de: T10, T11 y T12.

**Archivos:**
- Crear: `app/vercel.json`, con
  `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` y cabeceras de caché
  largas para `/assets/*`.
- Modificar: `docs/runbook.md` (sección «App web y Android»).

- [ ] **Paso 1: Crear el proyecto de Vercel `personal-os`**, tras el «sí» del usuario.
  - Equipo `app-canciones`, raíz `app/`, framework Vite, salida `dist`.
  - Variables `VITE_API_URL` (la URL de `personal-os-api`), `VITE_SUPABASE_URL` y
    `VITE_SUPABASE_PUBLISHABLE_KEY` (la clave obtenida con `get_publishable_keys`).
  - Desplegar.

- [ ] **Paso 2: CORS final.** En `personal-os-api`, ajustar `CORS_ORIGIN` con el dominio real
  de `personal-os` (con autorización del usuario) y volver a desplegar.

- [ ] **Paso 3: Prueba integral**, guiada con el usuario en el navegador integrado, con su
  login:
  - Login.
  - Recuperación de clave con el código, de punta a punta.
  - Crear, editar, completar y borrar una tarea.
  - Crear y borrar un proyecto y una nota.
  - Búsqueda «cafe» que encuentra «Café».
  - Cambiar el nivel de animaciones.
  - Probar con un ancho de 375 px y de 1280 px.
  - Instalar el APK del artefacto en el teléfono y repetir el login y una tarea.

- [ ] **Paso 4: Commit.** `chore(app): despliegue web en Vercel`.

### Tarea 14: Corte final y limpieza

Depende de: T13.

**Archivos:**
- Borrar:
  - `docker/`, `docker-compose.yml`
  - `scripts/backup.sh`, `scripts/backup-offsite.sh`, `scripts/tests/`
  - `backend/Dockerfile`
  - `frontend/`
  - `prototipos/`, que está ignorado y se borra del disco
- Modificar: `.github/workflows/ci.yml`, `.env.example`, `README.md` y `docs/runbook.md`.

- [ ] **Paso 1: Borrar.**
  - Ejecutar: `git rm -r docker docker-compose.yml scripts/backup.sh scripts/backup-offsite.sh scripts/tests backend/Dockerfile frontend`.
  - Luego borrar `prototipos/` del disco.
  - Comprobar con `grep -rniE "hexclave|docker|tailscale|mysql" --exclude-dir=node_modules --exclude-dir=.git .`.
    Solo pueden quedar menciones históricas en `scripts/migracion/` y en el historial de la
    spec.

- [ ] **Paso 2: CI.** Quitar los jobs `scripts` y `frontend` y dejar `backend`, `migracion` y
  `app`.

- [ ] **Paso 3: Documentación.**
  - `README.md`:
    - Funcionalidades con los módulos y «Hoy».
    - Stack (Ionic + Vue, Fastify, Supabase y Vercel).
    - El diagrama de arquitectura de la spec.
    - Puesta en marcha local (`app/` y `backend/` contra Supabase).
    - Despliegue, Android y la tabla de la API con el bloque `anillos`.
    - Una sección «Agregar un módulo»: carpeta, ficha, `MODULOS` y, si necesita datos, tabla y
      endpoints.
  - `docs/runbook.md`:
    - Operación en Vercel y Supabase.
    - Backups de Supabase.
    - Supabase sin pausa (el cron).
    - Rotar claves.
    - Regenerar el APK.
  - `.env.example`: solo variables de backend y app.

- [ ] **Paso 4: Verificar.**
  - Ejecutar: `corepack pnpm lint && corepack pnpm typecheck && corepack pnpm test && corepack pnpm build`
    en `backend/` y en `app/`.
  - Hacer push y abrir el PR, con autorización del usuario. El CI debe quedar en verde.

- [ ] **Paso 5: Commit.** `chore: retirar Docker y el frontend Next.js`.
