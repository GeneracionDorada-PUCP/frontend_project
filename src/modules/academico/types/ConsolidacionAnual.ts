export interface ResultadoConsolidacionAnual {
  matriculaId: string;
  estudiante: string;
  codigoEstudiante: string;
  grado: string;
  seccion: string;
  competenciaId: string;
  competencia: string;
  area: string;
  estado: 'CONSOLIDABLE' | 'EXONERADA_ANUAL' | 'BLOQUEADA';
  nivelRecomendado: string | null;
  nivelPersistido: string | null;
  registradoPor: string | null;
  valorOrdinal: number | null;
  periodoOrigen: number | null;
  notasPeriodos: Array<{ orden: number; estado: string; nivelLogro: string | null }>;
  advertencias: string[];
  bloqueos: string[];
}

export interface ConsolidacionAnualRespuesta {
  anioEscolarId: string;
  anio: number;
  estado: 'PROYECCION' | 'LISTA';
  periodos: Array<{ orden: number; estado: string }>;
  advertencias: string[];
  resumen: { total: number; consolidables: number; exoneradas: number; bloqueadas: number };
  resultados: ResultadoConsolidacionAnual[];
}

export interface ConsolidacionAnualGuardada {
  estado: 'CONSOLIDADA';
  totalCompetencias: number;
  creadas: number;
  actualizadas: number;
  exoneradas: number;
}
