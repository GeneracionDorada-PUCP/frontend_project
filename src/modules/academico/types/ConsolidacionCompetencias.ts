/**
 * Tipos para la consolidación colegiada de resultados por competencia (AC-H11)
 * Integrado con los resultados ponderados de contenidos (AC-H16).
 */

export type NivelLogroCNEB = 'AD' | 'A' | 'B' | 'C';

export type EstadoValidacionCompetencia =
  | 'VALIDADO'
  | 'PENDIENTE'
  | 'EMPATE_CRITICO'
  | 'EXONERADO';

export type EstadoCompetenciaBimestre =
  | 'PENDIENTE_VALIDAR'
  | 'VALIDADA'
  | 'CALCULADA'
  | 'NO_TRABAJADA';

/**
 * Aporte individual proveniente de un entregable de AC-H16
 * (Un entregable padre aporta un solo valor consolidado; una hoja aporta su nota terminal).
 */
export interface AporteCompetencia {
  id: string;
  entregableId: string;
  entregableTitulo: string;
  esPadre: boolean;
  cursoNombre?: string;
  docenteNombre?: string;
  notaOriginal: number | null;
  nivelLogro: NivelLogroCNEB | null;
  estado: 'CALIFICADO' | 'PENDIENTE' | 'EXONERADO';
  peso: number;
}

/**
 * Resultado derivado del cálculo por MODA institucional colegiada.
 */
export interface ModaSugerida {
  nivel: NivelLogroCNEB | null;
  esEmpate: boolean;
  nivelesEmpate: NivelLogroCNEB[];
  frecuencias: Record<NivelLogroCNEB, number>;
  totalVotos: number;
  textoResumen: string;
}

/**
 * Registro de consolidación de una competencia por estudiante y matrícula.
 */
export interface EstudianteConsolidacionCompetencia {
  matriculaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  estudiante: string;
  documento: string;
  aportes: AporteCompetencia[];
  modaSugerida: ModaSugerida;
  nivelFinal: NivelLogroCNEB | null;
  estadoValidacion: EstadoValidacionCompetencia;
  /** Indica si el nivel fue confirmado explícitamente por un docente. */
  esValidacionManual: boolean;
  observacion: string;
  ultimoDocente: string | null;
  fechaModificacion: string | null;
  bloqueadoPorPendiente: boolean;
}

/**
 * Resumen de una competencia curricular en el bimestre para la tarjeta del área.
 */
export interface CompetenciaBimestreResumen {
  competenciaId: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  cursosAportantes: string[];
  totalEntregables: number;
  entregablesCompletados: number;
  totalEstudiantes: number;
  estudiantesValidados: number;
  empatesCriticos: number;
  exonerados: number;
  estado: EstadoCompetenciaBimestre;
  trabajadaEnBimestre: boolean;
}

/**
 * Estado general de la fase colegiada de competencias del bimestre.
 */
export interface EstadoFaseCompetencias {
  finalizada: boolean;
  finalizadaEn: string | null;
  finalizadaPorDocente: string | null;
  totalCompetencias: number;
  competenciasValidadas: number;
  empatesCriticosTotales: number;
  puedeFinalizar: boolean;
}

