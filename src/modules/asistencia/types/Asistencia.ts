/** Estado con el que se marca a un alumno; la pantalla muestra `AUSENTE` como «Inasistencia». */
export type EstadoAsistencia = 'PRESENTE' | 'TARDANZA' | 'AUSENTE';

/**
 * Relación de una fecha con hoy: los fines de semana no hay clases, y entre los días lectivos solo
 * el de hoy admite registrar y corregir la asistencia.
 */
export type TipoDia = 'SIN_CLASES' | 'FUTURO' | 'HOY' | 'PASADO';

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
  editable: boolean;
  registroExiste: boolean;
  alumnos: AlumnoDelDia[];
}
