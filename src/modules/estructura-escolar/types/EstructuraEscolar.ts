/** Estado de un año escolar. */
export type EstadoAnioEscolar = 'POR_ABRIR' | 'ACTIVO' | 'CERRADO';

/** Año escolar tal como lo devuelve `GET /anio-escolar`. */
export interface AnioEscolar {
  id: string;
  institucionId?: string;
  politicaPromocionId?: string;
  anio: number;
  activo: EstadoAnioEscolar;
  fechaInicio?: string;
  fechaFin?: string;
  numPeriodos?: 'BIMESTRE' | 'TRIMESTRE' | 'SEMESTRE';
  institucion?: { id: string; nombre?: string };
  politicaPromocion?: { id: string; nombre?: string; version?: string };
}

export type ModalidadPeriodo = AnioEscolar['numPeriodos'];
export type EstadoPeriodoAcademico = 'POR_ABRIR' | 'ABIERTO' | 'CERRADO';

export interface PeriodoAcademico {
  id: string;
  anioEscolarId: string;
  fechaInicio: string;
  fechaFin: string;
  orden: number;
  estado: EstadoPeriodoAcademico;
  fechaCierre?: string | null;
}

export interface ActualizarAnioEscolarDto {
  activo?: EstadoAnioEscolar;
  fechaInicio?: string;
  fechaFin?: string;
  numPeriodos?: ModalidadPeriodo;
}

export interface CrearPeriodoAcademicoDto {
  anioEscolarId: string;
  fechaInicio: string;
  fechaFin: string;
  orden: number;
  estado?: EstadoPeriodoAcademico;
}

export type ActualizarPeriodoAcademicoDto = Partial<CrearPeriodoAcademicoDto> & {
  fechaCierre?: string | null;
};

/** Grado tal como lo devuelve `GET /grado`. */
export interface Grado {
  id: string;
  nombre: string;
  vigente: boolean;
  edadInferior?: number;
}

/** Área curricular del MINEDU (dato maestro, solo lectura) de `GET /area-curricular`. */
export interface AreaCurricular {
  id: string;
  nombre: string;
  descripcion?: string | null;
  vigencia: boolean;
}

/** Sección anual devuelta por /seccion-grado-anio; no pertenece a un periodo académico. */
export interface SeccionGradoAnio {
  id: string;
  nombre: string;
  aforo: number;
  gradoId: string;
  anioEscolarId: string;
  tutorDocenteId?: string | null;
  grado?: Grado;
  docente?: {
    id: string;
    activo: boolean;
    codigoDocente: string;
    persona?: { nombres: string; apellidoPaterno: string; apellidoMaterno?: string | null };
  } | null;
}

export interface CrearSeccionDto {
  nombre: string;
  aforo: number;
  gradoId: string;
  anioEscolarId: string;
  tutorDocenteId?: string | null;
}

/** El servicio backend actual solo aplica nombre, aforo y tutor al editar. */
export type EditarSeccionDto = Partial<
  Pick<CrearSeccionDto, 'nombre' | 'aforo' | 'tutorDocenteId'>
>;
