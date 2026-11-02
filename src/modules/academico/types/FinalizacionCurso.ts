/** Estado de un curso del docente en un bimestre (PV-02). */
export type EstadoAsignacionPeriodo = 'EN_PROCESO' | 'FINALIZADO';

export type EstadoConfiguracionCompetencias = 'CONFIGURADA' | 'INCOMPLETA' | 'NO_EVALUABLE';

export type CodigoBloqueoFinalizacion =
  | 'CONFIGURACION_INCOMPLETA'
  | 'COMPETENCIA_SIN_HOJAS'
  | 'NOTA_PENDIENTE'
  | 'EXONERACION_NO_VERIFICABLE';

/** Una razón concreta por la que el curso todavía no puede finalizarse. */
export interface MotivoBloqueoFinalizacion {
  codigo: CodigoBloqueoFinalizacion;
  mensaje: string;
  competencia?: string;
  estudiante?: string;
  hojas?: string[];
}

export interface ResumenValidacionFinalizacion {
  estudiantes: number;
  competencias: number;
  resultados: number;
  calificados: number;
  exonerados: number;
  pendientes: number;
  noVerificables: number;
}

export interface ValidacionFinalizacion {
  puedeFinalizar: boolean;
  esEvaluable: boolean;
  estadoConfiguracion: EstadoConfiguracionCompetencias;
  motivos: MotivoBloqueoFinalizacion[];
  resumen: ResumenValidacionFinalizacion;
}

export interface EstadoFinalizacionCurso {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  anioEscolarId: string;
  estado: EstadoAsignacionPeriodo;
  finalizadoPorId: string | null;
  fechaFinalizacion: string | null;
  periodoEstado: 'ABIERTO' | 'CERRADO' | 'POR_ABRIR';
}

/** Respuesta de la verificación previa; `validacion` es null cuando el curso ya está finalizado. */
export interface VerificacionFinalizacionCurso extends EstadoFinalizacionCurso {
  validacion: ValidacionFinalizacion | null;
}
