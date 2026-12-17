# Personal OS en Vercel + Supabase, con app web y Android (Ionic + Vue 3)

Fecha: 2026-12-17 · Estado: borrador para aprobación

## 1. Intención

Personal OS hoy corre en Docker en un equipo de casa (Next.js + Fastify + MySQL + Hexclave
autoalojado) y se usa desde fuera a través de Tailscale. El objetivo es:

- **Dejar de depender del equipo de casa:** todo pasa a **Vercel** (app web y API) y **Supabase**
  (base de datos y autenticación). Costo objetivo: **$0 al mes** en los planes gratuitos.
- **Usarla desde el navegador y desde el celular Android** con una app instalable (APK).
- **Rehacer la interfaz en Ionic + Vue 3**, con el mismo patrón que la app de la unidad 4
  (MusicApp), y con una identidad visual nueva, futurista y animada: **«Órbita»**.
- **Dejar la app preparada para crecer:** en el futuro se van a sumar apartados nuevos (por
  ejemplo, hábitos o finanzas). Agregar uno no debe obligar a rediseñar la navegación ni la
  pantalla principal.

Es una app personal: **un solo usuario**, el dueño.

## 2. Objetivos, no objetivos y anti-objetivos

**Objetivos**

1. Las mismas funciones que hoy: Knowledge, Projects, Tasks, búsqueda global y resumen del día,
   con datos aislados por usuario.
2. Un único código de interfaz que se publica como web (Vercel) y como APK (Capacitor).
3. Login con correo y clave, y **recuperación de clave con un código de 6 dígitos** por correo.
4. Un **registro de módulos**: cada apartado se declara en un solo sitio y la navegación, la
   pantalla «Hoy» y la búsqueda se arman a partir de ese registro.
5. Migrar los datos existentes de MySQL sin perder nada.

**No objetivos (por ahora)**

- Publicar en Play Store o hacer versión de iOS. El APK se instala a mano.
- Modo claro. «Órbita» es oscura por diseño.
- Funcionar sin conexión. La app necesita internet para leer y guardar; solo la interfaz va
  empaquetada en el APK.
- Construir los módulos futuros. Solo se deja preparado el mecanismo.
- Registro abierto a otras personas.

**Anti-objetivos (aunque funcione, sería un fracaso si…)**

- Las animaciones hacen que la app se sienta lenta o drenan la batería de un celular de gama
  media.
- Sumar un módulo nuevo obliga a tocar la barra de navegación, «Hoy» y la búsqueda a mano.
- Las tablas de Supabase quedan accesibles con la clave pública (`anon`) sin pasar por la API.
- Se pierde la búsqueda que ignora mayúsculas y tildes (café = cafe) pero distingue la ñ
  (año ≠ ano).

## 3. Restricciones

- **Solo Vercel y Supabase**, en planes gratuitos. Nada de Upstash, Docker en producción ni
  servidores propios.
  - Vercel Hobby: uso no comercial (es el caso). Permite crons diarios.
  - Supabase Free: 500 MB de base de datos y pausa del proyecto tras 7 días sin actividad. El
    correo que trae de fábrica envía pocos mensajes por hora y solo a miembros del proyecto, lo
    que alcanza para un único usuario que es el dueño.
- La API corre como **función serverless**: no hay memoria compartida entre peticiones ni
  conexiones persistentes, así que la base de datos se usa a través del **pooler** de Supabase.
- El APK carga la interfaz desde `capacitor://localhost` / `https://localhost`. La API tiene que
  aceptar esos orígenes (CORS) y la autenticación no puede depender de cookies de terceros.
- Node 24 y pnpm, igual que hoy.
- La carpeta `project/` de la raíz es privada del usuario (su `.env` y backups) y nunca se
  commitea. Se agrega a `.gitignore`.

## 4. Enfoques considerados

### 4.1 Cómo llevar la interfaz al celular

| Enfoque | Qué implica | Resultado |
| --- | --- | --- |
| A. Exportar el Next.js actual como estático y empaquetarlo con Capacitor | Cambiar 6 rutas dinámicas a parámetros de consulta y quitar lo que depende del servidor de Next | Descartado |
| B. El APK como envoltorio de la web de Vercel (`server.url`) | No se toca el frontend; sin internet se ve en blanco | Descartado: es un navegador con ícono |
| **C. Rehacer la interfaz en Ionic + Vue 3 + Capacitor** | Se reescribe el frontend; el backend se reutiliza | **Elegido por el usuario** |

Motivo de C (en palabras del usuario): evitar problemas de compatibilidad al mezclar Next con
Capacitor, que quede mejor optimizada para el celular y aprovechar para mejorar la parte visual.
Además, es el stack que ya domina por la unidad 4.

### 4.2 Dónde vive la API

Con un cliente móvil, la API tiene que ser un servicio propio. Se mantiene **Fastify como
proyecto separado en Vercel** (igual que la API Spring Boot de la unidad 4). Se descartó llevarla
a Route Handlers de Next porque Next deja de existir con el enfoque C.

### 4.3 Dirección visual

| Propuesta | Idea | Resultado |
| --- | --- | --- |
| «Agenda con separadores» | Clara, sobria, cada módulo es un separador de color | Descartada: el usuario pidió algo futurista |
| **«Órbita»** | Oscura, HUD, un anillo luminoso por módulo, animaciones vistosas | **Elegida** |

Prototipo de referencia (descartable, sin commitear): `prototipos/prototipo-orbita.html`.

### 4.4 Recuperación de clave

Se eligió **código de 6 dígitos (OTP)** en lugar de enlace mágico. Funciona igual en web y en el
APK y no requiere configurar enlaces profundos de Android.

## 5. Arquitectura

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

Estructura del repositorio al terminar:

```text
/
├─ app/                 # Ionic + Vue 3 + Capacitor (reemplaza a frontend/)
├─ backend/             # API Fastify + Prisma (Postgres)
├─ docs/                # runbook actualizado y este documento
├─ scripts/migracion/   # script único de migración de datos MySQL → Supabase
└─ .github/workflows/   # CI (backend y app) y build del APK
```

`frontend/` (Next.js) se mantiene hasta que la app nueva tenga todas las funciones y luego se
elimina en un commit propio.

## 6. Backend

### 6.1 Base de datos: de MySQL a Postgres en Supabase

- Prisma: `provider = "postgresql"`, adaptador `@prisma/adapter-pg` en lugar de
  `@prisma/adapter-mariadb`.
- Conexiones:
  - `DATABASE_URL` → pooler en modo transacción (puerto 6543) para la API serverless.
  - `DIRECT_URL` → conexión directa (puerto 5432), solo para migraciones.
- Las 4 migraciones actuales son SQL de MySQL. Se reemplazan por **una migración inicial de
  Postgres** generada desde el schema, más una migración escrita a mano para lo que Prisma no
  modela (búsqueda y seguridad, abajo). El historial MySQL queda en git.
- El modelo de datos no cambia, salvo el usuario (6.3). Se conservan `BigInt` autoincremental,
  enums `TaskStatus` / `TaskPriority`, cascadas y los índices actuales.

**Búsqueda sin tildes pero con ñ.** Hoy la intercalación `utf8mb4_es_0900_ai_ci` hace que
`café = cafe` y `año ≠ ano`. En Postgres:

- Se crea una función `IMMUTABLE` `sin_tildes(text)` que pasa a minúsculas y quita las tildes de
  las vocales (á→a, é→e, í→i, ó→o, ú→u, ü→u), **sin tocar la ñ**. No se usa la extensión
  `unaccent` porque convierte ñ→n.
- Las búsquedas de texto (`search.repository.ts`, y los filtros de texto de knowledge y
  projects) comparan `sin_tildes(columna) LIKE '%' || sin_tildes($termino) || '%'`. Como Prisma no
  puede expresar esto, esas consultas pasan a SQL parametrizado (`$queryRaw` con plantilla, nunca
  concatenando texto del usuario).
- Opcional, a criterio de quien lo construya: índices de trigramas (`pg_trgm`) sobre
  `sin_tildes(...)` si la búsqueda se vuelve lenta. Con el volumen de un solo usuario no hace
  falta al inicio.
- La normalización de tags y tecnologías a minúsculas se mantiene en el código.

### 6.2 Seguridad de la base

- **RLS activado en todas las tablas, sin políticas**, como en la unidad 4. La API se conecta con
  un rol que lo ignora, y nadie puede leer ni escribir con las claves `anon` o `authenticated`.
- Además se revocan los permisos de `anon` y `authenticated` sobre el esquema `public`.
- Tras aplicar las migraciones, los avisos de seguridad de Supabase (advisors) deben quedar sin
  errores.

### 6.3 Autenticación con Supabase Auth

- El backend ya verifica JWT con `jose` y JWKS. Solo cambia la configuración:
  - JWKS: `https://<ref>.supabase.co/auth/v1/.well-known/jwks.json` (el proyecto usa claves de
    firma asimétricas).
  - Issuer: `https://<ref>.supabase.co/auth/v1`. Audience: `authenticated`.
- Variables: se reemplazan las `HEXCLAVE_*` por `SUPABASE_URL`, `SUPABASE_JWKS_URL`,
  `SUPABASE_JWT_ISSUER` y `SUPABASE_JWT_AUDIENCE`.
- Tabla `users`: `stack_user_id` pasa a `auth_user_id` (UUID de Supabase, claim `sub`). La
  sincronización perezosa del usuario a partir del token se mantiene igual.
- El registro queda **desactivado** en Supabase. El único usuario se crea desde el panel.
- La API sigue sin manejar contraseñas: login, código de recuperación y cambio de clave los hace
  la app directamente contra Supabase Auth.

### 6.4 Despliegue en Vercel

- `backend/` es un proyecto de Vercel independiente. La app Fastify se exporta como función. Es
  responsabilidad de quien lo construya confirmar el mecanismo actual de Vercel para Fastify (con
  cero configuración o con un punto de entrada en `api/`). `prisma generate` corre en el build.
- `trustProxy` pasa a confiar en la cabecera de Vercel, para que el rate limit vea la IP real.
- **Rate limit:** se mantiene `@fastify/rate-limit` en memoria. En serverless cada instancia lleva
  su propio contador, así que es una protección parcial. Se acepta para una app de un usuario y
  se documenta.
- **CORS:** el dominio web de Vercel, `capacitor://localhost`, `https://localhost` y el servidor
  de desarrollo de Vite. Se configuran con `CORS_ORIGIN` como lista separada por comas.
- **Supabase sin pausa:** un cron diario de Vercel llama a `GET /api/v1/health/ready`, que hace
  `SELECT 1` y mantiene el proyecto activo.

### 6.5 Cuentas, región y variables

- **Supabase:** un proyecto **nuevo**, `personal-os`, en la organización actual. La cuenta ya
  tiene `AppCanciones` (unidad 4), hoy pausado, y el plan gratis permite dos activos. Región
  `us-east-1`.
- **Vercel:** dos proyectos en el equipo existente (`app-canciones`): `personal-os-api` y
  `personal-os`. Las funciones van en `iad1` (us-east-1), la misma región que la base, para que
  cada consulta no cruce el continente.
- **Correo de recuperación:**
  - En Supabase Auth, el código queda en 6 dígitos.
  - Se edita la plantilla «Reset password» para que muestre `{{ .Token }}` en lugar del enlace.
- **Variables de la app:** `VITE_API_URL`, `VITE_SUPABASE_URL` y
  `VITE_SUPABASE_PUBLISHABLE_KEY`. Son públicas por naturaleza: la clave publicable no da acceso a
  las tablas gracias a 6.2.
- **Identificador de Android:** `com.omercado.personalos`, nombre visible «Personal OS».

### 6.6 Lo que no cambia

Capas `routes → controllers → services → repositories`, validación con Zod, envelope
`{ data, meta? }`, serialización de BigInt a string, cabeceras de seguridad, manejo de errores y
todos los endpoints y contratos de `/api/v1`. Los tests de Vitest se adaptan donde dependen de
MySQL o Hexclave y deben seguir pasando.

## 7. App (Ionic + Vue 3 + Capacitor)

### 7.1 Stack

Ionic 8 + Vue 3 + TypeScript + Vite + Vue Router (de Ionic) + Capacitor, en sus versiones
estables actuales. `@supabase/supabase-js` para auth. GSAP para animaciones. Chart.js con
`vue-chartjs` para los gráficos. Las fuentes van incluidas en la app (`@fontsource`), sin Google
Fonts en tiempo de ejecución, para que el APK no dependa de internet para verse bien.

### 7.2 Arquitectura hexagonal (como la unidad 4)

```text
app/src/
├─ dominio/          # modelos (Nota, Proyecto, Tarea, Usuario) y reglas puras
├─ aplicacion/       # casos de uso y puertos (interfaces)
├─ infraestructura/  # adaptadores: ApiHttp, AuthSupabase, Preferencias (Capacitor)
├─ modulos/          # un directorio por módulo + el registro de módulos
└─ ui/               # shell, componentes compartidos, tema «Órbita», animaciones
```

Dependencias solo hacia adentro. Inyección con `provide/inject`. El dominio no conoce Vue,
Ionic ni Supabase.

### 7.3 Registro de módulos (la pieza que permite crecer)

Cada módulo exporta una ficha:

```ts
interface ModuloApp {
  id: string;                 // "tareas"
  nombre: string;             // "Tareas"
  color: string;              // token de «Órbita», p. ej. var(--tareas)
  icono: string;
  rutas: RouteRecordRaw[];    // pantallas propias
  anillo?: () => Promise<{ valor: number; etiqueta: string }>; // 0..1 para «Hoy»
  tarjetaHoy?: Component;     // tarjeta que aporta a «Hoy»
  busqueda?: TipoBusqueda;    // tipo que aporta a la búsqueda global
}
```

A partir de la lista de fichas:

- **El router** registra las rutas de cada módulo.
- **La barra inferior (móvil)** muestra «Hoy», hasta 3 módulos fijados y «Más». Los módulos
  fijados se guardan en Preferencias y se cambian manteniendo presionado un módulo en «Más».
  Por defecto: Tareas, Proyectos y Conocimiento.
- **«Más»** muestra una cuadrícula con todos los módulos.
- **En pantallas anchas (≥ 992 px)** la barra inferior pasa a ser una columna lateral con todos
  los módulos, y las listas usan dos paneles (lista y detalle).
- **«Hoy»** dibuja un anillo por cada módulo que declara `anillo` y apila sus `tarjetaHoy`.
- **La búsqueda global** ofrece como filtros los tipos que declaran los módulos.

Agregar un módulo = crear su carpeta, su ficha y sumarlo a la lista. Si necesita datos nuevos,
también tablas y endpoints en el backend.

### 7.4 Pantallas (paridad con hoy)

- **Acceso:** login (correo y clave) y «¿Olvidaste tu clave?»:
  1. Correo.
  2. Código de 6 dígitos.
  3. Clave nueva, y entra.
  La sesión persiste en Preferencias de Capacitor (y en `localStorage` en web) y el token se
  renueva solo.
- **Hoy:**
  - Núcleo HUD con los anillos y el porcentaje del día.
  - Tareas de hoy y vencidas, que se pueden marcar desde ahí.
  - Proyecto en curso y última nota.
  - «Tu actividad»: entradas por categoría, proyectos por estado y actividad de los últimos
    meses (los gráficos del dashboard actual, con Chart.js y el estilo «Órbita»).
- **Tareas:**
  - Lista agrupada por día según la zona horaria del dispositivo (como hoy), con vencidas
    arriba y una tira semanal en lugar del calendario.
  - Crear, editar, borrar y marcar como hecha.
  - Prioridad y proyecto vinculado.
- **Proyectos:**
  - Lista con filtro por estado.
  - Detalle con descripción, URL, repositorio, tecnologías y sus tareas.
  - Crear, editar y borrar.
- **Conocimiento:**
  - Lista con filtros por categoría, etiqueta y texto.
  - Detalle con el contenido en texto plano, respetando saltos de línea como hoy.
  - Crear, editar y borrar, con etiquetas libres.
- **Búsqueda global:** desde «Hoy» y desde la barra superior en escritorio, con filtro por tipo
  y paginación.
- **Cuenta:** correo del usuario, cambiar clave, preferencia de animaciones y cerrar sesión.

Las categorías, estados y prioridades, con sus etiquetas en español, se copian tal cual de
`frontend/lib/constants.ts`.

### 7.5 Definición de los anillos

- **Tareas:** completadas hoy ÷ (pendientes con vencimiento hoy + vencidas + completadas hoy).
  Sin tareas, el anillo queda lleno.
- **Proyectos:** de las tareas de proyectos «en progreso», completadas ÷ total. Sin tareas,
  vacío.
- **Conocimiento:** días de los últimos 7 con al menos una nota creada o editada ÷ 7.
- **Centro:** el promedio de los anillos, en porcentaje.

Cálculo en el backend, en `GET /dashboard/metrics?tz=` (hoy definido junto a la búsqueda, en
`search.routes.ts`), extendido con un bloque `anillos`. Un módulo
futuro que no tenga endpoint propio puede calcularlo en la app.

### 7.6 Identidad visual «Órbita»

- **Color:**

  | Token | Valor | Uso |
  | --- | --- | --- |
  | noche | `#070B1C` | Fondo |
  | panel | `#10173A` | Superficies |
  | línea | `#26306A` | Bordes |
  | texto | `#E6ECFF` | Texto principal |
  | tenue | `#8D97C7` | Texto secundario |
  | tareas | `#FFB547` | Módulo Tareas |
  | proyectos | `#4DE3C1` | Módulo Proyectos |
  | notas | `#8B7CFF` | Módulo Conocimiento |
  | alerta | `#FF5C7A` | Vencidas y errores |

  Hay una lista reservada de colores para módulos futuros, que se elige en la ficha del módulo.
  Todos deben dar contraste AA sobre `panel`.
- **Tipografía:** Unbounded para los títulos y las cifras, y Manrope para el texto.
- **Estilo:** superficies de vidrio oscuro con borde fino, una franja luminosa del color del
  módulo y un brillo suave (glow) solo en los elementos del módulo activo.
- **Animaciones (GSAP):**
  - Al abrir «Hoy», los anillos se dibujan y el porcentaje cuenta hasta su valor. Alrededor
    gira un anillo de marcas.
  - Al completar una tarea: la casilla se rellena con un trazo, salen chispas y el anillo
    avanza.
  - Al cambiar de módulo: una onda del color del módulo sale desde el botón tocado, y el
    contenido entra escalonado.
  - El indicador de la barra salta con rebote.
  - De fondo, estrellas con paralaje y una rejilla en perspectiva.
- **Ajuste «Animaciones»:** completas, suaves o mínimas.
  - Completas: todo lo anterior.
  - Suaves: sin fondo animado, sin desenfoque y sin barridos de luz.
  - Mínimas: solo transiciones cortas de opacidad.
  - Por defecto: completas en escritorio, suaves en Android.
  - Si el sistema pide reducir movimiento, se fuerza «mínimas».
  - El fondo animado se pausa cuando la app pasa a segundo plano.
- **Calidad mínima:**
  - Objetivos táctiles de 44 px como mínimo.
  - Foco visible con teclado.
  - Textos con contraste AA.
  - El botón «atrás» de Android funciona en toda la navegación.

## 8. Migración de datos

1. Restaurar el backup más reciente de `project/backups/*/mysql-personal_os.sql.gz` en un MySQL
   temporal local (Docker, solo para esta tarea).
2. Crear el usuario en Supabase Auth y anotar su UUID.
3. Ejecutar `scripts/migracion/` (script de Node de un solo uso) que:
   - Lee de MySQL.
   - Escribe en Supabase por la conexión directa, conservando los IDs y las fechas.
   - Asigna el UUID nuevo a `users.auth_user_id`.
   - Reajusta las secuencias de Postgres.
4. Verificar que coinciden los conteos por tabla y abrir algunas notas, proyectos y tareas en la
   app.

El script no se ejecuta en CI y no guarda credenciales en el repositorio.

## 9. CI y entrega

- **Backend:** el mismo job de ahora (formato, lint, tipos, tests, build), sin MySQL.
- **App:** lint, tipos, tests (Vitest) y build web.
- **APK:** un workflow manual que genera un APK de depuración como artefacto descargable. El
  APK firmado para uso diario se genera en local con un keystore que nunca entra al
  repositorio.
- **Despliegue:** Vercel despliega solo desde `main`, en dos proyectos: la API (`backend/`) y la
  web (`app/`).
- **Limpieza:**
  - Se eliminan `docker/`, `docker-compose.yml`, `scripts/backup*.sh`, sus tests y el job
    `scripts` del CI.
  - Se eliminan `frontend/` y `prototipos/` al terminar.
  - Se actualizan `.env.example`, `README.md` y `docs/runbook.md`.
  - Se agregan `project/` y `prototipos/` a `.gitignore`.

## 10. Orden de trabajo

1. **Base de datos:** proyecto de Supabase, Prisma con Postgres, migraciones (incluidas
   `sin_tildes` y RLS) y tests del backend en verde.
2. **Auth en el backend:** Supabase Auth en el verificador, usuario único creado y registro
   desactivado.
3. **API en Vercel:** despliegue, CORS, cron de salud y prueba con un token real.
4. **Migración de datos** (sección 8).
5. **App base:**
   - Proyecto Ionic + Vue con la arquitectura hexagonal.
   - Tema «Órbita».
   - Login y recuperación con código.
   - Registro de módulos, barra inferior, «Más» y columna lateral.
6. **Módulos:** Tareas, Proyectos, Conocimiento y búsqueda global, con paridad completa.
7. **«Hoy»:** anillos, tarjetas, «Tu actividad» y todas las animaciones con el ajuste de
   intensidad.
8. **Android y cierre:** Capacitor, APK, CI, limpieza y documentación.

Cada fase termina con la app o la API funcionando y verificada antes de seguir.

## 11. Decisiones que quedan para quien lo construya

- El mecanismo exacto de Vercel para servir Fastify y su configuración de build.
- La organización interna de los componentes de Vue y los estados de carga, vacío y error,
  siguiendo el tono de la interfaz actual.
- Si se usan índices de trigramas para la búsqueda.
- Los detalles finos de las curvas y duraciones de las animaciones, partiendo del prototipo.
- La cobertura de tests de la app. Como mínimo: dominio, casos de uso, registro de módulos y
  fórmulas de los anillos. Los tests e2e de Playwright se van con `frontend/`.
- La estrategia de ramas. Se recomienda una rama por fase del orden de trabajo.

## 12. Decisiones tomadas por Claude (para que el usuario las revise)

- La API sigue en Fastify, separada, en lugar de reescribirla.
- La búsqueda usa una función propia `sin_tildes` en lugar de `unaccent`, para respetar la ñ.
- Se mantiene el rate limit en memoria, aunque en serverless sea parcial.
- El registro de usuarios queda cerrado.
- modo claro y oscuro ligado a el  tema del dispositivo.
- Gráficos con Chart.js y el calendario del dashboard pasa a ser una tira semanal en Tareas.
- Las fórmulas de los anillos (7.5).
- Animaciones «suaves» por defecto en Android.
- Un cron diario para que Supabase no se pause.
- `frontend/` convive con la app nueva hasta tener paridad.
- Proyecto de Supabase nuevo en `us-east-1` y funciones de Vercel en `iad1`.
- Identificador de Android `com.omercado.personalos`.
