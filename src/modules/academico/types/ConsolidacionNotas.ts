export type EstadoConsolidacion =
  'CALIFICADO' | 'PENDIENTE' | 'EXONERADO_SIN_NOTA' | 'NO_VERIFICABLE';

export interface ResultadoConsolidacion {
  matriculaId: string;
  estudiante: string;
  competenciaId: string;
  competencia: string;
  estado: EstadoConsolidacion;
  entregablesAplicables: number;
  evidenciasCalificadas: number;
  evidenciasPendientes: number;
  exoneraciones: number;
  promedioExacto: string | null;
  promedioMostrado: string | null;
  nivelLogro: { id: string; nombre: string; valorOrdinal: number } | null;
  nivelLogroSugerido?: { id: string; nombre: string; valorOrdinal: number } | null;
  esValidacionManual?: boolean;
  observacion?: string | null;
  docenteValidador?: string | null;
  fechaValidacion?: string | null;
  completo: boolean;
  faltantes: string[];
  hojasPendientes: { id: string; titulo: string; estado: string }[];
  hojasNoVerificables: { id: string; titulo: string; motivo: string }[];
}

export interface ValidacionCompetenciaEstudiantePayload {
  matriculaId: string;
  competenciaId: string;
  nivel: string;
  observacion?: string;
}

export interface ConsolidacionNotasRespuesta {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  anioEscolarId: string;
  anio: number;
  tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO';
  periodoEstado: string;
  resultados: ResultadoConsolidacion[];
  notasPersistidas: number;
  completo: boolean;
  observaciones: string[];
  origen: 'CALCULADO' | 'PERSISTIDO';
}

export type ConsolidacionNotasRespuestaDto = ConsolidacionNotasRespuesta;
export type ResultadoConsolidacionItem = ResultadoConsolidacion;
