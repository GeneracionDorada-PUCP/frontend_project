import type { EstadoPeriodo } from './EvaluacionesNotas';

export interface FilaCierreGeneral {
  asignacionCursoId: string;
  curso: string;
  grado: string;
  seccion: string;
  docente: string;
  configuracion: 'CONFIGURADA' | 'NO_EVALUABLE' | 'INCOMPLETA';
  observaciones: string[];
  estadoFinalizacion: 'EN_PROCESO' | 'FINALIZADO';
  bloquea: boolean;
  motivo: string | null;
  detalleBloqueos: Array<{
    matriculaId: string;
    estudiante: string;
    competenciaId: string;
    competencia: string;
    estado: string;
    entregables: Array<{ id: string; titulo: string }>;
  }>;
}

export interface VerificacionCierreGeneral {
  periodoAcademicoId: string;
  anioEscolarId: string;
  anio: number;
  orden: number;
  estado: EstadoPeriodo;
  fechaCierre: string | null;
  puedeCerrar: boolean;
  bloqueosAnuales: Array<{
    matriculaId: string;
    estudiante: string;
    grado: string;
    seccion: string;
    competencia: string;
    area: string;
    bloqueos: string[];
  }>;
  asignaciones: FilaCierreGeneral[];
  resumen: {
    total: number;
    finalizadas: number;
    enProceso: number;
    noEvaluables: number;
    incompletas: number;
  };
}
