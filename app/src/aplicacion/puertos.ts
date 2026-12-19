/**
 * Puertos de la aplicación: lo que los casos de uso y la UI esperan del exterior. Los
 * adaptadores de `infraestructura/` los implementan (API HTTP, Supabase Auth) y se inyectan
 * con `provide/inject`, así la UI y los tests no dependen de `fetch` ni de Supabase.
 */
import type {
  KnowledgeCategory,
  ProjectStatus,
  TaskPriority,
  TaskStatus,
} from "../dominio/constantes";
import type {
  DiaTareas,
  Etiqueta,
  MetaLista,
  MetricasDashboard,
  NotaConocimiento,
  Proyecto,
  ResultadoBusqueda,
  ResumenDashboard,
  Tarea,
} from "../dominio/modelos";

/** Página de un listado: los elementos y su paginación. */
export interface Lista<T> {
  items: T[];
  meta: MetaLista;
}

/** Lo mínimo que el cliente HTTP necesita de la sesión. */
export interface ProveedorSesion {
  /** Token de acceso vigente, o `null` si no hay sesión. */
  tokenAcceso(): Promise<string | null>;
  /** Renueva la sesión. Devuelve `false` si no se pudo (hay que volver a iniciar sesión). */
  renovar(): Promise<boolean>;
  /** Avisa cuando la sesión expira sin remedio. Devuelve la función para dejar de escuchar. */
  alExpirar(cb: () => void): () => void;
}

export interface AuthPuerto extends ProveedorSesion {
  iniciarSesion(email: string, clave: string): Promise<void>;
  cerrarSesion(): Promise<void>;
  usuarioActual(): Promise<{ email: string } | null>;
  /** Paso 1 de «¿Olvidaste tu clave?»: envía el código de 6 dígitos al correo. */
  enviarCodigoRecuperacion(email: string): Promise<void>;
  /** Paso 2: valida el código; si es correcto deja una sesión abierta para cambiar la clave. */
  verificarCodigo(email: string, codigo: string): Promise<void>;
  /** Paso 3 (y «Cambiar clave» en Cuenta). */
  cambiarClave(nueva: string): Promise<void>;
}

// --- Tareas -------------------------------------------------------------------------------

/** Filtros de `GET /api/v1/tasks` (copia de `TaskListParams`). */
export interface ParamsTareas {
  q?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: string;
  from?: string;
  to?: string;
  overdue?: boolean;
  dueToday?: boolean;
  /**
   * Con `true` la API responde el conteo por día en lugar de tareas. Para eso está
   * `TareasPuerto.dias()`, que tipa bien la respuesta.
   */
  groupByDay?: boolean;
  /** Zona horaria IANA; por defecto, la del dispositivo. */
  tz?: string;
  page?: number;
  pageSize?: number;
}

/** Datos editables de una tarea (copia de `TaskInput`). */
export interface EntradaTarea {
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueAt?: string | null;
  projectId?: string | null;
}

export interface TareasPuerto {
  listar(params: ParamsTareas): Promise<Lista<Tarea>>;
  /** Tareas pendientes por día, agrupadas en la zona del dispositivo. */
  dias(params: Omit<ParamsTareas, "groupByDay">): Promise<DiaTareas[]>;
  obtener(id: string): Promise<Tarea>;
  crear(entrada: EntradaTarea): Promise<Tarea>;
  actualizar(id: string, entrada: Partial<EntradaTarea>): Promise<Tarea>;
  /** Marca como hecha o vuelve a pendiente. */
  alternar(id: string): Promise<Tarea>;
  borrar(id: string): Promise<void>;
}

// --- Proyectos ----------------------------------------------------------------------------

/** Filtros de `GET /api/v1/projects` (copia de `ProjectListParams`). */
export interface ParamsProyectos {
  q?: string;
  status?: ProjectStatus;
  page?: number;
  pageSize?: number;
}

/** Cuerpo de crear/actualizar un proyecto (copia de `ProjectInput`). */
export interface EntradaProyecto {
  name: string;
  description: string | null;
  status: ProjectStatus;
  url: string | null;
  repositoryUrl: string | null;
  technologies: string[];
}

export interface ProyectosPuerto {
  listar(params: ParamsProyectos): Promise<Lista<Proyecto>>;
  obtener(id: string): Promise<Proyecto>;
  crear(entrada: EntradaProyecto): Promise<Proyecto>;
  actualizar(id: string, entrada: EntradaProyecto): Promise<Proyecto>;
  borrar(id: string): Promise<void>;
}

// --- Conocimiento -------------------------------------------------------------------------

/** Filtros de `GET /api/v1/knowledge` (copia de `KnowledgeListParams`). */
export interface ParamsConocimiento {
  q?: string;
  category?: KnowledgeCategory;
  tag?: string;
  page?: number;
  pageSize?: number;
}

/** Cuerpo de crear/actualizar una nota (copia de `KnowledgeInput`). */
export interface EntradaConocimiento {
  title: string;
  content: string;
  category: KnowledgeCategory;
  tags: string[];
}

export interface ConocimientoPuerto {
  listar(params: ParamsConocimiento): Promise<Lista<NotaConocimiento>>;
  obtener(id: string): Promise<NotaConocimiento>;
  crear(entrada: EntradaConocimiento): Promise<NotaConocimiento>;
  actualizar(id: string, entrada: EntradaConocimiento): Promise<NotaConocimiento>;
  borrar(id: string): Promise<void>;
  etiquetas(): Promise<Etiqueta[]>;
}

// --- Búsqueda y panel ---------------------------------------------------------------------

/** Tipos que acepta el filtro de la búsqueda global. */
export type TipoBusqueda = "all" | "knowledge" | "projects" | "tasks";

export interface ParamsBusqueda {
  q: string;
  type?: TipoBusqueda;
  page?: number;
  pageSize?: number;
}

export interface BusquedaPuerto {
  buscar(params: ParamsBusqueda): Promise<Lista<ResultadoBusqueda>>;
}

export interface DashboardPuerto {
  resumen(): Promise<ResumenDashboard>;
  metricas(): Promise<MetricasDashboard>;
}

/** Lector de huella del teléfono. */
export interface HuellaPuerto {
  /** Hay lector y al menos una huella registrada. */
  disponible(): Promise<boolean>;
  /** Pide la huella; `false` si se cancela o no coincide. */
  pedir(): Promise<boolean>;
}

/** Avisos del teléfono (tareas por vencer). */
export interface AvisosPuerto {
  /** Pide el permiso la primera vez y registra este teléfono. Se puede llamar varias veces. */
  activar(): Promise<void>;
  /** Este teléfono deja de recibir avisos de la cuenta. Necesita la sesión abierta. */
  desactivar(): Promise<void>;
  /** Avisa con la ruta de la tarea cuando se toca una notificación. */
  alTocar(abrir: (ruta: string) => void): void;
}
