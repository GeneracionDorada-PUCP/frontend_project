export type TipoPersona = 'docente' | 'estudiante' | 'apoderado';

export interface PersonaDatos {
  id: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
  dni: string;
  fechaNacimiento?: string | null;
  genero?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  correo?: string | null;
  cuenta_usuario?: {
    id: string;
    correo_acceso: string;
    estado: string;
    correo_confirmado: boolean;
  } | null;
}

export interface PersonaEncontradaDni {
  id: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno?: string | null;
  dni: string;
  correo?: string | null;
  telefono?: string | null;
  roles: string[];
  docente?: { id: string; codigo_docente: string; activo: boolean } | null;
  estudiante?: { id: string; codigo_estudiante: string } | null;
  apoderado?: { id: string } | null;
  tiene_cuenta?: boolean;
}

export interface DocenteComponenteItem {
  componente_curricular_id: string;
  componente_curricular: {
    id: string;
    nombre: string;
    codigo: string;
    horas_semanas?: number | null;
    descripcion?: string | null;
  };
}

/**
 * Estado que el servidor calcula de cada persona para mostrarlo: la interfaz solo lo pinta. Solo lo reciben
 * el Administrador y el Director; `null` o ausente significa que no hay estado que mostrar.
 */
export type EstadoPersona = 'ACTIVO' | 'INACTIVO' | 'PENDIENTE' | 'BLOQUEADO';

export interface DocenteItem {
  id: string;
  personaId?: string;
  codigoDocente: string;
  fechaIngreso: string;
  activo: boolean;
  observaciones?: string | null;
  persona: PersonaDatos;
  componentesCurriculares?: Array<{
    id: string;
    nombre: string;
    codigo: string;
    horasSemanas?: number | null;
  }>;
  docente_componente?: DocenteComponenteItem[];
  /** Roles de la cuenta del docente; el servidor solo los envía a quien tiene el rol Administrador. */
  roles?: string[];
  /** Estado que se muestra; el servidor solo lo envía al Administrador y al Director. */
  estado?: EstadoPersona | null;
}

export interface EstudianteApoderadoItem {
  id?: string;
  parentesco: string;
  esPrincipal?: boolean;
  es_principal?: boolean;
  persona?: PersonaDatos;
  apoderado?: {
    id: string;
    persona?: PersonaDatos;
  };
}

export interface EstudianteItem {
  id: string;
  personaId?: string;
  codigoEstudiante: string;
  activo?: boolean;
  /** Activo si tiene matrícula vigente en el año escolar activo; el servidor solo lo envía al Administrador y al Director. */
  estado?: EstadoPersona | null;
  fechaCreacion?: string;
  persona: PersonaDatos;
  apoderados?: EstudianteApoderadoItem[];
  estudiante_apoderado?: EstudianteApoderadoItem[];
}

export interface ApoderadoEstudianteItem {
  id?: string;
  codigoEstudiante?: string;
  parentesco: string;
  esPrincipal?: boolean;
  es_principal?: boolean;
  persona?: PersonaDatos;
  estudiante?: {
    id: string;
    codigo_estudiante?: string;
    codigoEstudiante?: string;
    persona?: PersonaDatos;
  };
}

export interface ApoderadoItem {
  id: string;
  personaId?: string;
  activo?: boolean;
  /** Estado que se muestra, según su cuenta; el servidor solo lo envía al Administrador y al Director. */
  estado?: EstadoPersona | null;
  fechaCreacion?: string;
  persona: PersonaDatos;
  estudiantes?: ApoderadoEstudianteItem[];
  estudiante_apoderado?: ApoderadoEstudianteItem[];
}

export interface ComponenteCurricularItem {
  id: string;
  nombre: string;
  codigo: string;
  horasSemanas?: number | null;
  areaCurricular?: {
    id: string;
    nombre: string;
  };
}

export interface AnioEscolarItem {
  id: string;
  anio: number;
  activo: 'ACTIVO' | 'POR_ABRIR' | 'CERRADO';
}

export interface SeccionDisponibleTutoria {
  id: string;
  nombre: string;
  aforo: number;
  grado: {
    id: string;
    nombre: string;
  };
  anioEscolar?: {
    id: string;
    anio: number;
  };
}

/**
 * Sección en la que el docente es tutor, de `GET /docentes/:id/tutorias`. Los campos
 * `gradoNombre`, `anio` y `anio_escolar_id` son nombres alternativos que las vistas aceptan
 * como respaldo.
 */
export interface TutoriaDocente {
  id?: string;
  seccionId?: string;
  nombre?: string;
  seccionNombre?: string;
  aforo?: number;
  grado?: { id: string; nombre: string };
  anioEscolar?: { id: string; anio: number; estado?: string };
  gradoNombre?: string;
  anio?: number;
  anio_escolar_id?: string;
}

/**
 * Curso que el docente dicta en una sección, de `GET /docentes/:id/asignaciones`. Los campos en
 * snake_case (`docente_componente`, `horario.seccion_grado_anio`) son la forma alternativa que
 * las vistas aceptan como respaldo.
 */
export interface AsignacionDocente {
  id?: string;
  asignacionId?: string;
  componenteCurricular?: { id: string; nombre: string };
  /** Grado de la sección; el servidor lo trae al nivel de la asignación. */
  grado?: { id?: string; nombre: string };
  seccion?: { id: string; nombre: string; grado?: { nombre: string } };
  anioEscolar?: { id: string; anio: number };
  docente_componente?: { componente_curricular?: { nombre: string } };
  horario?: {
    seccion_grado_anio?: {
      nombre: string;
      grado?: { nombre: string };
      anio_escolar?: { anio: number };
    };
  };
}

export interface CreateDocentePayload {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  dni: string;
  fechaNacimiento: string;
  genero: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  codigoDocente: string;
  fechaIngreso: string;
  activo?: boolean;
  componentesCurricularesIds: string[];
}

export interface CreateEstudiantePayload {
  codigoEstudiante: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  dni: string;
  fechaNacimiento?: string;
  genero?: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  apoderadoId?: string;
  parentesco?: string;
  esPrincipal?: boolean;
}

export interface CreateApoderadoPayload {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  dni: string;
  fechaNacimiento?: string;
  genero?: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  estudianteId?: string;
  parentesco?: string;
  esPrincipal?: boolean;
}

export interface UpdateDocentePayload {
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  dni?: string;
  fechaNacimiento?: string;
  genero?: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  codigoDocente?: string;
  fechaIngreso?: string;
  activo?: boolean;
  componentesCurricularesIds?: string[];
}

export interface UpdateEstudiantePayload {
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  dni?: string;
  fechaNacimiento?: string;
  genero?: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  codigoEstudiante?: string;
  apoderadoId?: string;
  parentesco?: string;
  esPrincipal?: boolean;
}

export interface UpdateApoderadoPayload {
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  dni?: string;
  fechaNacimiento?: string;
  genero?: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  estudianteId?: string;
  parentesco?: string;
  esPrincipal?: boolean;
}

// --- GESTIÓN DE ROLES (TR-H09) ---

/** Los seis roles del sistema, con los nombres con que el servidor los envía. */
export type RolNombre =
  'Director' | 'Administrador' | 'Docente' | 'Tutor' | 'Apoderado' | 'Estudiante';

/** Roles que se asignan, quitan o registran desde la gestión de roles; Tutor y Estudiante van por otras vías. */
export type RolGestionable = 'Director' | 'Administrador' | 'Docente' | 'Apoderado';

/** Perfiles que la gestión de roles crea, reactiva o da de baja junto con el rol. */
export type PerfilGestionado = 'Docente' | 'Apoderado';

/** Motivos por los que un cambio de roles se rechaza o una opción de rol no se puede editar. */
export type MotivoRol =
  | 'ESTUDIANTE_EXCLUSIVO'
  | 'TUTOR_GESTIONADO_POR_TUTORIA'
  | 'DOCENTE_ES_TUTOR'
  | 'APODERADO_UNICO_DE_ESTUDIANTES'
  | 'DOCENTE_CON_CLASES_ASIGNADAS'
  | 'AUTOQUITAR_ADMINISTRADOR'
  | 'ULTIMO_ADMINISTRADOR'
  | 'SIN_ROLES';

/** Avisos que no impiden guardar un cambio de roles. */
export type AdvertenciaRoles = 'SIN_DIRECTOR' | 'VARIOS_DIRECTORES';

/**
 * Estado de un rol en la ventana de gestión: si está marcado, si la cuenta tiene su perfil vigente, si
 * se puede cambiar y por qué no.
 */
export interface OpcionRol {
  rol: RolNombre;
  marcado: boolean;
  /** El perfil que lleva el rol (docente o apoderado) está vigente; `false` si nunca existió o se dio de baja. */
  tienePerfil: boolean;
  editable: boolean;
  /** Motivo por el que no se puede cambiar; `null` si se puede (o si la persona no tiene cuenta). */
  motivo: MotivoRol | null;
  /** Lo que bloquea el cambio cuando el motivo es un conteo (estudiantes o clases); `null` en los demás casos. */
  cantidad: number | null;
}

/** Respuesta de `GET /usuarios/personas/:personaId/roles`. */
export interface VistaRolesPersona {
  personaId: string;
  nombre: string;
  tieneCuenta: boolean;
  correoAcceso: string | null;
  estadoCuenta: string | null;
  roles: RolNombre[];
  /** Los cuatro roles gestionables con su situación. */
  opciones: OpcionRol[];
  /** Directores activos sin contar a esta persona, para avisar antes de guardar. */
  directoresActivosOtros: number;
  /** Ids de los cursos del perfil de docente dado de baja, para pre-marcarlos al reactivarlo. */
  cursosAnteriores: string[];
}

/** Respuesta de `PUT /usuarios/personas/:personaId/roles`. */
export interface ResultadoFijarRoles {
  roles: RolNombre[];
  advertencias: AdvertenciaRoles[];
  /** Perfiles que se crearon o reactivaron con el cambio. */
  perfilesActivados: PerfilGestionado[];
  /** Perfiles que se dieron de baja con el cambio (baja lógica, el historial se conserva). */
  perfilesDadosDeBaja: PerfilGestionado[];
}

/** Qué se hace con la cuenta: bloquearla o devolverle el acceso. */
export type AccionBloqueo = 'BLOQUEAR' | 'DESBLOQUEAR';

/** Respuesta de `GET /usuarios/personas/:personaId/cuenta/bloqueo`. */
export interface VistaBloqueo {
  tieneCuenta: boolean;
  estadoCuenta: string | null;
  /** Acción que corresponde; `null` si no tiene cuenta o está inactiva. */
  accion: AccionBloqueo | null;
  permitido: boolean;
  /** Por qué no se puede (`CUENTA_PROPIA`, `ULTIMO_ADMINISTRADOR`, `SIN_CUENTA`...); `null` si se puede. */
  motivo: string | null;
  /** Bloquearla dejaría al colegio sin Director activo. */
  avisaSinDirector: boolean;
}

/** Respuesta de `POST /usuarios/personas/:personaId/cuenta/bloquear`. */
export interface ResultadoBloquear {
  estadoCuenta: string;
  advertencias: AdvertenciaRoles[];
}

/** Respuesta de `POST /usuarios/personas/:personaId/cuenta/desbloquear`. */
export interface ResultadoDesbloquear {
  estadoCuenta: string;
}

/**
 * Rechazo de una regla en el `detalle` del 422; `rol` es `null` cuando no corresponde a un rol y
 * `cantidad` cuenta lo que bloquea (estudiantes o clases) cuando el motivo es un conteo.
 */
export interface RechazoRol {
  rol: RolNombre | null;
  motivo: MotivoRol;
  cantidad?: number;
}

/** Datos personales de la ficha de una persona; la fecha de nacimiento va como AAAA-MM-DD. */
export interface FichaPersona {
  personaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  dni: string;
  fechaNacimiento: string;
  genero: string | null;
  telefono: string | null;
  direccion: string | null;
}

/** Cuenta con Director o Administrador, con todos sus roles y los datos personales de su ficha. */
export interface FilaAdministrativo extends FichaPersona {
  cuentaId: string;
  correoAcceso: string;
  estadoCuenta: string;
  estado: EstadoPersona;
  roles: RolNombre[];
}

/** Cuentas activas con cada rol; no depende de los filtros. */
export interface ResumenAdministrativos {
  directores: number;
  administradores: number;
}

/** Respuesta de `GET /usuarios/administrativos`: todas las filas y el resumen; el cliente pagina. */
export interface ListaAdministrativos {
  items: FilaAdministrativo[];
  resumen: ResumenAdministrativos;
}

/** Cuerpo de `POST /usuarios/personas`; la fecha va como AAAA-MM-DD y `cursosIds` solo se admite con el rol Docente. */
export interface PayloadRegistrarPersona {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  dni: string;
  fechaNacimiento: string;
  genero: string;
  telefono?: string;
  direccion?: string;
  correoAcceso: string;
  roles: RolGestionable[];
  cursosIds?: string[];
  /** Estudiantes a cargo del apoderado, existentes o nuevos; solo con el rol Apoderado. */
  estudiantesACargo?: VinculoConEstudiantePayload[];
}

/** Respuesta del alta de una persona: la cuenta queda pendiente y se informan los perfiles creados. */
export interface PersonaRegistrada {
  personaId: string;
  cuentaId: string;
  correoAcceso: string;
  advertencias: AdvertenciaRoles[];
  perfilesActivados: PerfilGestionado[];
  /** Estudiantes creados y enlazados; solo viene si se indicaron estudiantes a cargo. */
  vinculos?: { estudiantesCreados: number; estudiantesVinculados: number };
}

/**
 * Cuerpo de `PATCH /usuarios/personas/:personaId`: solo se escriben los campos enviados. `null` en un
 * campo opcional lo borra; el DNI y el correo de acceso se pueden corregir.
 */
export interface PayloadActualizarPersona {
  nombres?: string;
  dni?: string;
  /** Cambia a la vez el usuario de inicio de sesión y el correo de contacto de la persona. */
  correoAcceso?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string | null;
  fechaNacimiento?: string;
  genero?: string;
  telefono?: string | null;
  direccion?: string | null;
}

/** Parentesco entre un apoderado y un estudiante; son los valores del enum del servidor. */
export type Parentesco =
  'MADRE' | 'PADRE' | 'TUTOR_LEGAL' | 'ABUELO_A' | 'HERMANO_A' | 'TIO_A' | 'OTRO';

/** Apoderado vigente que devuelve la búsqueda. */
export interface ApoderadoEncontrado {
  apoderadoId: string;
  nombreCompleto: string;
  dni: string;
  cantidadEstudiantes: number;
}

/** Estudiante vigente que devuelve la búsqueda. */
export interface EstudianteEncontrado {
  estudianteId: string;
  nombreCompleto: string;
  dni: string;
  gradoActual: string | null;
  apoderadoPrincipal: string | null;
}

/** Datos de una persona que se crea dentro de un vínculo; la fecha va como AAAA-MM-DD. */
export interface PersonaVinculadaPayload {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string;
  dni: string;
  fechaNacimiento: string;
  telefono?: string;
  correo?: string;
}

/** Apoderado nuevo: lleva correo de acceso porque recibe una cuenta. */
export interface ApoderadoNuevoPayload extends PersonaVinculadaPayload {
  correoAcceso: string;
}

/** Estudiante nuevo: el género es obligatorio y no lleva cuenta. */
export interface EstudianteNuevoPayload extends PersonaVinculadaPayload {
  genero: string;
}

/** Un apoderado del estudiante: existente (`apoderadoId`) o nuevo (`nuevo`), con su parentesco y si es el principal. */
export interface VinculoConApoderadoPayload {
  apoderadoId?: string;
  nuevo?: ApoderadoNuevoPayload;
  parentesco: Parentesco;
  esPrincipal: boolean;
}

/** Un estudiante a cargo del apoderado: existente (`estudianteId`) o nuevo (`nuevo`). */
export interface VinculoConEstudiantePayload {
  estudianteId?: string;
  nuevo?: EstudianteNuevoPayload;
  parentesco: Parentesco;
  esPrincipal: boolean;
}

/** Cuerpo de `POST /usuarios/estudiantes`. */
export interface PayloadRegistrarEstudiante {
  estudiante: EstudianteNuevoPayload;
  apoderados: VinculoConApoderadoPayload[];
}

/** Respuesta del alta de un estudiante; `cuentasPendientes` trae los correos cuya cuenta no se pudo generar. */
export interface EstudianteRegistrado {
  estudianteId: string;
  personaId: string;
  apoderadosNuevos: { apoderadoId: string; correoAcceso: string }[];
  cuentasPendientes: string[];
}

/** Un apoderado del estudiante tal como está guardado, con a cuántos estudiantes tiene a cargo en total. */
export interface ApoderadoDelEstudiante {
  apoderadoId: string;
  personaId: string;
  nombreCompleto: string;
  dni: string;
  parentesco: Parentesco;
  esPrincipal: boolean;
  cantidadEstudiantes: number;
}

/** Un estudiante a cargo del apoderado tal como está guardado, con cuántos otros apoderados tiene. */
export interface EstudianteDelApoderado {
  estudianteId: string;
  nombreCompleto: string;
  dni: string;
  gradoActual: string | null;
  parentesco: Parentesco;
  esPrincipal: boolean;
  otrosApoderados: number;
  apoderadoPrincipal: string | null;
}

/** Respuesta de reemplazar los apoderados de un estudiante; `cuentasPendientes` trae los correos sin cuenta. */
export interface ApoderadosReemplazados {
  apoderadosNuevos: { apoderadoId: string; correoAcceso: string }[];
  cuentasPendientes: string[];
}

/** Respuesta de reemplazar los estudiantes de un apoderado. */
export interface EstudiantesReemplazados {
  estudiantesCreados: number;
  estudiantesVinculados: number;
  estudiantesQuitados: number;
}
