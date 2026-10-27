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
