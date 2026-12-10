import type { EstadoPeriodo } from './EvaluacionesNotas';

export type EstadoCeldaLibreta =
  'CALIFICADO' | 'PENDIENTE' | 'VACIO' | 'EXONERADO' | 'NO_VERIFICABLE' | 'NO_TRABAJADA';

export interface HojaLibreta {
  id: string;
  titulo: string;
  descripcion: string | null;
  estado: string;
  pesoComponente: number;
  fechaLimite: string | null;
  competencia: { id: string; nombre: string } | null;
  /** Todas las competencias que evalúa; la primera es `competencia`. */
  competencias?: { id: string; nombre: string }[];
  unidad: string | null;
  estadoResultado: EstadoCeldaLibreta;
  resultado: string | null;
}

export interface UnidadLibreta {
  id: string | null;
  titulo: string;
  descripcion?: string | null;
  pesoComponente: number | null;
  padreId?: string | null;
  resultado: string | null;
  subunidades?: UnidadLibreta[];
  hojas: HojaLibreta[];
}

export interface BimestreCursoLibreta {
  periodoAcademicoId: string;
  orden: number;
  estado: EstadoCeldaLibreta;
  resultado: string | null;
  calificados: number;
  exigidos: number;
  unidades: UnidadLibreta[];
}

export interface CursoLibreta {
  asignacionCursoId: string;
  curso: string;
  areaCurricular: string | null;
  docente: string;
  horasSemanales: number;
  detalleDisponible: boolean;
  bimestres: BimestreCursoLibreta[];
  /** Referencial: promedio de los bimestres, no una nota anual oficial. */
  calificacionFinal: string | null;
}

export interface CeldaCompetenciaLibreta {
  periodoAcademicoId: string;
  orden: number;
  estado: EstadoCeldaLibreta;
  resultado: string | null;
  nivelLogro: string | null;
}

export interface CompetenciaLibreta {
  competenciaId: string;
  competencia: string;
  cursos: string[];
  docentes: string[];
  areaCurricular?: string | null;
  bimestres: CeldaCompetenciaLibreta[];
  calificacionFinal?: string | null;
  completo: boolean;
}

export interface PeriodoLibreta {
  id: string;
  orden: number;
  estado: EstadoPeriodo;
}

export interface AsistenciaPeriodoLibreta {
  periodoAcademicoId: string;
  orden: number;
  inasistenciasJustificadas: number;
  inasistenciasInjustificadas: number;
  tardanzasJustificadas: number;
  tardanzasInjustificadas: number;
}

export interface ComportamientoPeriodoLibreta {
  periodoAcademicoId: string;
  orden: number;
  nota: string | null;
  observacion?: string | null;
}

export interface ApreciacionTutorLibreta {
  periodoAcademicoId: string;
  orden: number;
  texto: string | null;
}

export interface LibretaNotas {
  matriculaId: string;
  estudiante: {
    id: string;
    codigo: string;
    nombre: string;
    dni: string | null;
    correo: string | null;
  };
  grado: string;
  seccion: string;
  tutor: string | null;
  anioEscolarId: string;
  anio: number;
  tipoRegistro: 'CUANTITATIVO' | 'CUALITATIVO' | null;
  periodos: PeriodoLibreta[];
  cursos: CursoLibreta[];
  competencias: CompetenciaLibreta[];
  asistencia?: AsistenciaPeriodoLibreta[];
  comportamiento?: ComportamientoPeriodoLibreta[];
  apreciaciones?: ApreciacionTutorLibreta[];
  resultadoAnualOficial: null;
  observaciones: string[];
}

export interface AnioLibreta {
  id: string;
  anio: number;
  estado: string;
}

export interface SeccionLibreta {
  id: string;
  nombre: string;
  grado: string;
}

export interface EstudianteLibreta {
  matriculaId: string;
  estudianteId: string;
  codigo: string;
  nombre: string;
  dni: string | null;
  correo: string | null;
  grado: string;
  seccion: string;
  anioEscolarId: string;
  anio: number;
}

/** Bloque de hojas que muestra el modal de detalle: una unidad o una competencia. */
export interface SeccionDetalleLibreta {
  id: string;
  titulo: string;
  subtitulo?: string;
  resultado: string | null;
  hojas: HojaLibreta[];
}
