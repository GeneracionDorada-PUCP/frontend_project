/** Estado con el que se marca a un alumno; la pantalla muestra `AUSENTE` como «Inasistencia». */
export type EstadoAsistencia = 'PRESENTE' | 'TARDANZA' | 'AUSENTE';

/**
 * Relación de una fecha con hoy: fuera del año escolar no se registra nada, los fines de semana no
 * hay clases, y entre los días lectivos solo el de hoy admite registrar y corregir la asistencia.
 */
export type TipoDia = 'FUERA_DEL_ANIO' | 'SIN_CLASES' | 'FUTURO' | 'HOY' | 'PASADO';

/** Primer y último día del año escolar de la sección, `AAAA-MM-DD`, ambos incluidos. */
export interface RangoAnioEscolar {
  inicio: string;
  fin: string;
}

/** Sección a cargo del tutor, tal como la devuelve `GET /asistencia/mi-seccion`. */
export interface SeccionDelTutor {
  id: string;
  nombre: string;
  grado: string;
}

/** Alumno con matrícula confirmada en la sección. */
export interface AlumnoConfirmado {
  matriculaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  dni: string;
}

/** Estado y observación ya guardados para un alumno en el día. */
export interface DatosRegistro {
  estado: EstadoAsistencia;
  observacion: string | null;
}

/** Registro enviado al guardar el día completo. */
export interface RegistroEntrada {
  matriculaId: string;
  estado: EstadoAsistencia;
  observacion?: string | null;
}

/** Cambio enviado al corregir el día: solo trae lo que se modifica. */
export interface CambioEntrada {
  matriculaId: string;
  estado?: EstadoAsistencia;
  observacion?: string | null;
}

/** Alumno del día; `registro` es `null` mientras no se haya marcado. */
export interface AlumnoDelDia extends AlumnoConfirmado {
  registro: DatosRegistro | null;
}

/** Asistencia de una fecha de la sección del tutor; la devuelven la consulta, el registro y la corrección. */
export interface DiaDeAsistencia {
  seccion: SeccionDelTutor;
  fecha: string;
  tipoDia: TipoDia;
  anioEscolar: RangoAnioEscolar;
  editable: boolean;
  registroExiste: boolean;
  alumnos: AlumnoDelDia[];
}

/**
 * Situación de la pantalla de un día: define qué se puede hacer. `registrado` y `editando` son
 * ambos de hoy con registro existente; en `editando` se está corrigiendo.
 */
export type ModoAsistencia =
  | 'fueraDelAnio'
  | 'sinClases'
  | 'futuro'
  | 'pendiente'
  | 'registrado'
  | 'editando'
  | 'consulta'
  | 'sinRegistro';

/** Lo que el tutor lleva marcado para un alumno antes de guardar; `observacion` vacía es sin observación. */
export interface EntradaBorrador {
  estado: EstadoAsistencia | null;
  observacion: string;
}

/** Conteos y porcentajes (un decimal) del día para la franja de resumen. */
export interface TotalesAsistencia {
  alumnos: number;
  presentes: number;
  tardanzas: number;
  ausentes: number;
  porcentajePresentes: number;
  porcentajeTardanzas: number;
  porcentajeAusentes: number;
}

/** Id del periodo «Todo el año» en las peticiones del reporte; el servidor lo devuelve igual en `periodo.id`. */
export const ID_PERIODO_ANIO = 'anio';

/** Bimestre del año escolar. «Todo el año» llega como un periodo con `id` `anio` y `orden` 0. */
export interface PeriodoDelReporte {
  id: string;
  orden: number;
  /** Primer día, `AAAA-MM-DD`. */
  inicio: string;
  /** Último día, `AAAA-MM-DD`. */
  fin: string;
  /** Falso mientras el periodo no ha empezado: no se puede reportar. */
  seleccionable: boolean;
}

/**
 * Totales de un alumno en el periodo. Incidencia es una tardanza o una inasistencia; la tardanza cuenta
 * como asistencia en `porcentajeAsistencia`, que es `null` si el alumno no tiene registros.
 */
export interface ResumenAlumno extends AlumnoConfirmado {
  presentes: number;
  tardanzas: number;
  inasistencias: number;
  diasConRegistro: number;
  porcentajeAsistencia: number | null;
  incidencias: number;
  justificadas: number;
  inasistenciasJustificadas: number;
  tardanzasJustificadas: number;
}

/** Totales de toda la sección para las tarjetas del reporte. */
export interface ResumenSeccion {
  totalInasistencias: number;
  inasistenciasSinJustificar: number;
  totalTardanzas: number;
  tardanzasSinJustificar: number;
  incidencias: number;
  justificadas: number;
  /** Justificadas sobre incidencias; `null` si no hay incidencias. */
  porcentajeJustificadas: number | null;
}

/** Reporte de asistencia de la sección del tutor, tal como lo devuelve `GET /asistencia/mi-seccion/reporte`. */
export interface ReporteDeAsistencia {
  seccion: SeccionDelTutor;
  /** Bimestres del año escolar; no incluye «Todo el año». */
  periodos: PeriodoDelReporte[];
  /** Periodo reportado; `null` si ningún periodo del año ha empezado. */
  periodo: PeriodoDelReporte | null;
  /** Último día contado, `AAAA-MM-DD`; `null` si no hay periodo. */
  fechaCorte: string | null;
  resumen: ResumenSeccion;
  alumnos: ResumenAlumno[];
}

/** Archivo `.xlsx` del reporte con el nombre que propone el servidor. */
export interface ArchivoReporte {
  blob: Blob;
  nombreArchivo: string;
}

export type MotivoJustificacion =
  | 'ENFERMEDAD'
  | 'CITA_MEDICA'
  | 'EMERGENCIA_FAMILIAR'
  | 'FALLECIMIENTO_DE_FAMILIAR'
  | 'PROBLEMA_DE_TRANSPORTE'
  | 'VIAJE_FAMILIAR'
  | 'OTRO';

export interface IncidenciaJustificable {
  registroAsistenciaId: string;
  fecha: string;
  estado: Extract<EstadoAsistencia, 'TARDANZA' | 'AUSENTE'>;
  matriculaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string | null;
  dni: string;
  justificacion: {
    id: string;
    motivo: MotivoJustificacion;
    fecha: string;
    justificadaPor: string;
    fechaModificacion: string;
  } | null;
}
