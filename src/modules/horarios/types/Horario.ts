import type { EstadoAnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';

/** Día de la semana de una clase; el horario escolar va de lunes a viernes. */
export type DiaSemana = 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES';

/** Días en el orden en que se muestran las columnas de la matriz, con su texto en pantalla. */
export const DIAS_SEMANA: readonly { valor: DiaSemana; etiqueta: string }[] = [
  { valor: 'LUNES', etiqueta: 'Lunes' },
  { valor: 'MARTES', etiqueta: 'Martes' },
  { valor: 'MIERCOLES', etiqueta: 'Miércoles' },
  { valor: 'JUEVES', etiqueta: 'Jueves' },
  { valor: 'VIERNES', etiqueta: 'Viernes' },
];

/** Estado de un horario: en borrador se edita; publicado es el horario aprobado. */
export type EstadoHorario = 'BORRADOR' | 'PUBLICADO';

/**
 * Situación de un curso frente a sus horas semanales: `SIN_HORAS_DEFINIDAS` ocurre cuando el curso
 * no tiene horas semanales y, mientras tanto, impide aprobar el horario.
 */
export type EstadoCurso = 'COMPLETO' | 'INCOMPLETO' | 'EXCEDIDO' | 'SIN_HORAS_DEFINIDAS';

/** Códigos de error de negocio que envía el armado de horarios. */
export type CodigoErrorHorario =
  | 'HORARIO_NO_EDITABLE'
  | 'ESTADO_INVALIDO'
  | 'FRANJA_INVALIDA'
  | 'BLOQUES_NO_CONTIGUOS'
  | 'DOCENTE_DISTINTO'
  | 'ASIGNACION_INEXISTENTE'
  | 'CELDA_VACIA'
  | 'CRUCE'
  | 'HORAS_EXCEDIDAS'
  | 'HORARIO_INCOMPLETO'
  | 'HORARIO_MODIFICADO'
  | 'HORARIO_SIN_AULA'
  | 'ESPACIO_NO_ENCONTRADO'
  | 'ESPACIO_INACTIVO'
  | 'ESPACIO_CAPACIDAD_INSUFICIENTE';

/** Aula base de una sección: donde recibe sus clases cuando no tienen espacio propio. */
export interface AulaBaseSeccion {
  id: string;
  nombre: string;
  capacidad: number;
}

/** Sección tal como la resumen las respuestas del armado de horarios. */
export interface SeccionResumen {
  id: string;
  nombre: string;
  gradoId: string;
  gradoNombre: string;
  anioEscolarId: string;
  estadoAnio: EstadoAnioEscolar;
  aforo: number;
  /** Aula base de la sección; null o ausente si todavía no tiene. */
  aulaBase?: AulaBaseSeccion | null;
}

/** Fila de `GET /horarios/secciones`: la sección y el estado de su horario (null si no tiene). */
export interface SeccionConEstadoHorario {
  seccion: SeccionResumen;
  estadoHorario: EstadoHorario | null;
}

/** Hora pedagógica de la jornada; `horaInicio` y `horaFin` vienen como `HH:mm`. */
export interface Franja {
  id: string;
  orden: number;
  horaInicio: string;
  horaFin: string;
}

/**
 * Celda de la matriz. `INICIO` es la primera franja de una clase y trae su `alto` en franjas;
 * `CONTINUACION` son las siguientes franjas de esa misma clase y ya están cubiertas por la celda
 * de inicio.
 */
export type CeldaMatriz =
  | { tipo: 'VACIA' }
  | {
      tipo: 'INICIO';
      componenteId: string;
      docenteId: string;
      alto: number;
      espacio?: EspacioDeClase;
    }
  | { tipo: 'CONTINUACION'; componenteId: string; docenteId: string; espacio?: EspacioDeClase };

/**
 * Aula de una clase: su espacio propio (`PROPIA`) o, si no tiene, el aula base de la sección
 * (`AULA_BASE`). Una clase sin ninguno de los dos no trae `espacio`.
 */
export interface EspacioDeClase {
  id: string;
  nombre: string;
  origen: 'PROPIA' | 'AULA_BASE';
}

export type CeldasPorDia = Record<DiaSemana, CeldaMatriz>;

/** Fila de la matriz: una franja con sus cinco celdas, o un receso entre dos horas. */
export type FilaMatriz =
  | { tipo: 'FRANJA'; franja: Franja; celdas: CeldasPorDia }
  | {
      tipo: 'RECESO';
      despuesDeHora: number;
      horaInicio: string;
      horaFin: string;
      duracionMin: number;
    };

export interface MatrizHorario {
  filas: FilaMatriz[];
}

/** Avance de un curso frente a las horas semanales que exige su plan. */
export interface AvanceCurso {
  componenteId: string;
  nombre: string;
  horasRequeridas: number | null;
  horasAsignadas: number;
  docenteId: string | null;
  estado: EstadoCurso;
}

export interface DocenteResumen {
  id: string;
  nombre: string;
}

/** Cambio de configuración que dejó el horario desactualizado; el servidor redacta el mensaje. */
export interface AdvertenciaHorario {
  codigo: 'DOCENTE_NO_DISPONIBLE' | 'CURSO_FUERA_DEL_GRADO' | 'HORAS_MODIFICADAS';
  mensaje: string;
}

/** Horario de una sección tal como lo devuelve `GET /horarios/secciones/:id` y toda edición. */
export interface VistaHorario {
  seccion: SeccionResumen;
  /** `false` cuando la sección aún no tiene horario; entonces `matriz` es null. */
  existe: boolean;
  estado: EstadoHorario | null;
  aprobadoPorId: string | null;
  fechaAprobacion: string | null;
  matriz: MatrizHorario | null;
  cursos: AvanceCurso[];
  docentes: DocenteResumen[];
  /** Cambios de configuración que dejaron el horario desactualizado; vacío si todo está al día. */
  advertencias: AdvertenciaHorario[];
  /** Verdadero cuando todos los cursos cumplen exactamente sus horas: solo entonces se aprueba. */
  completo: boolean;
}

/** Choque de una franja con otra clase, de la sección o de un docente. */
export interface Cruce {
  tipo: 'SECCION' | 'DOCENTE' | 'ESPACIO';
  dia: DiaSemana;
  franjaId: string;
  seccionId?: string;
  espacioId?: string;
}

export interface DisponibilidadDocente {
  docente: DocenteResumen;
  /** Franjas en las que el docente ya está ocupado en otra sección; vacío si está libre. */
  cruces: Cruce[];
}

/** Respuesta de `GET /horarios/secciones/:id/disponibilidad`. */
export interface VistaDisponibilidad {
  /** Docente que ya dicta el curso en este horario; si existe, es el único que se ofrece. */
  docenteFijoId: string | null;
  crucesSeccion: Cruce[];
  docentes: DisponibilidadDocente[];
}

/** Respuesta de `GET /horarios/secciones/:id/cursos/:componenteId/docentes`. */
export interface VistaDocentesCurso {
  /** Docente que dicta hoy el curso en este horario; null si el curso aún no tiene clases. */
  docenteActualId: string | null;
  /** Docentes habilitados, con sus cruces en todas las clases del curso. */
  docentes: DisponibilidadDocente[];
}

/** Cuerpo de `PUT /horarios/secciones/:id/clases`. */
export interface ColocarClaseDto {
  componenteId: string;
  docenteId: string;
  dia: DiaSemana;
  /** Franjas consecutivas que ocupa la clase, en el orden de la jornada. */
  franjaIds: string[];
  /** Espacio propio de la clase; sin él usa el aula base de la sección. */
  espacioId?: string | null;
}

/** Cuerpo de `PATCH /horarios/secciones/:id/clases/espacio`; con `espacioId` null vuelve al aula base. */
export interface CambiarEspacioClaseDto {
  dia: DiaSemana;
  franjaIds: string[];
  espacioId: string | null;
}

/** Espacio que se puede elegir (o que se descartó) para una clase. */
export interface EspacioOfrecido {
  id: string;
  nombre: string;
  tipo: string;
  capacidad: number;
}

/** Por qué un espacio no se puede elegir para una clase. */
export interface MotivoEspacioNoDisponible {
  codigo: 'OCUPADO' | 'CAPACIDAD_INSUFICIENTE';
  mensaje: string;
  seccionId?: string;
}

/** Respuesta de `GET /horarios/secciones/:id/espacios`. */
export interface VistaEspacios {
  /** Aula base de la sección: la opción por defecto; no se repite en las listas. */
  aulaBase: AulaBaseSeccion | null;
  /** Otra sección que ya usa el aula base en esas franjas; null si está libre. */
  aulaBaseOcupada: { seccionId?: string; mensaje: string } | null;
  disponibles: EspacioOfrecido[];
  noDisponibles: { espacio: EspacioOfrecido; motivo: MotivoEspacioNoDisponible }[];
}

/** Parámetros de `GET /horarios/secciones/:id/espacios`. */
export interface ConsultaEspacios {
  dia: DiaSemana;
  franjaIds: string[];
}

/** Clase del horario que todavía no tiene aula: sin espacio propio y sin aula base en la sección. */
export interface ClaseSinAula {
  componenteId: string;
  dia: DiaSemana;
  franjaIds: string[];
}

/** Cuerpo de `POST /horarios/secciones/:id/clases/liberar`. */
export interface LiberarClaseDto {
  dia: DiaSemana;
  franjaIds: string[];
}

/** Parámetros de `GET /horarios/secciones/:id/disponibilidad`. */
export interface ConsultaDisponibilidad {
  componenteId: string;
  dia: DiaSemana;
  franjaIds: string[];
}
