import type { ValidacionFinalizacion } from './FinalizacionCurso';

export type EstadoPeriodo = 'ABIERTO' | 'CERRADO' | 'POR_ABRIR';

/** Avance de notas de un curso del docente en un bimestre. */
export interface ResumenCursoNotas {
  asignacionCursoId: string;
  curso: string;
  areaCurricular: string | null;
  docente: string;
  grado: string;
  seccion: string;
  anioEscolarId: string;
  anio: number;
  periodoAcademicoId: string;
  periodoOrden: number;
  periodoEstado: EstadoPeriodo;
  estudiantes: number;
  entregablesHoja: number;
  entregablesBorrador: number;
  entregablesCompletos: number;
  estudiantesCompletos: number;
  registrosCalificados: number;
  registrosExigidos: number;
  exonerados: number;
  porcentaje: number;
  estadoFinalizacion: 'EN_PROCESO' | 'FINALIZADO';
  fechaFinalizacion: string | null;
}

/** Estado de la segunda etapa que se muestra en la tarjeta del curso. */
export interface EstadoCompetenciasTarjeta {
  contenidoAreaCompleto: boolean;
  pendientesContenido: Array<{ nombre: string; docente: string | null }>;
  consolidacionFinalizada: boolean;
  sinCompetenciasEvaluables: boolean;
}

/** Entregable hoja de un curso y bimestre con su contexto y avance. */
export interface HojaCursoNotas {
  id: string;
  titulo: string;
  descripcion: string | null;
  estado: 'HABILITADO' | 'CERRADO' | 'BORRADOR';
  fechaLimite: string | null;
  pesoComponente: number;
  unidad: { id: string; titulo: string; pesoComponente: number } | null;
  competencia: { id: string; nombre: string } | null;
  /** Todas las competencias que evalúa; la primera es `competencia`. */
  competencias?: { id: string; nombre: string }[];
  /** Falso cuando las competencias son de la unidad o tipo que contiene a la hoja. */
  competenciaPropia?: boolean;
  total: number;
  calificados: number;
  exonerados: number;
  pendientes: number;
  noVerificables: number;
}

export interface CompetenciaCobertura {
  id: string;
  nombre: string;
}

export interface HojaCobertura {
  id: string;
  titulo: string;
  competenciaId: string;
  estado?: string;
}

/** Cobertura curricular de A2 para un curso y bimestre. */
export interface CoberturaCurso {
  esEvaluable: boolean;
  estadoConfiguracion: 'CONFIGURADA' | 'NO_EVALUABLE' | 'INCOMPLETA';
  todasLasCompetenciasCubiertas: boolean;
  competenciasExigibles: CompetenciaCobertura[];
  competenciasCubiertas: CompetenciaCobertura[];
  competenciasFaltantes: CompetenciaCobertura[];
  hojas: HojaCobertura[];
  totalExigibles: number;
  totalCubiertas: number;
  observaciones: string[];
}

/** Año escolar en el que el docente tiene cursos. */
export interface AnioDocente {
  id: string;
  anio: number;
  estado: string;
}

/** Situación con la que se presenta un curso en su tarjeta. */
export type SituacionCurso =
  'SIN_ENTREGABLES' | 'PENDIENTE' | 'LISTO' | 'REQUISITOS' | 'FINALIZADO' | 'CERRADO' | 'POR_ABRIR';

/** Resultado de la validación de A4 para un curso con sus notas completas. */
export type ValidacionPorCurso = Record<string, ValidacionFinalizacion | undefined>;
