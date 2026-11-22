/**
 * Tipos para la gestión del catálogo de Áreas Curriculares y Competencias del MINEDU.
 */

export interface Competencia {
  id: string;
  areaCurricularId: string;
  nombre: string;
  descripcion?: string | null;
  ciclo: string;
  fechaCreacion?: string;
  fechaModificacion?: string;
  fechaEliminacion?: string | null;
}

export interface CreateCompetenciaDto {
  areaCurricularId: string;
  nombre: string;
  descripcion?: string;
  ciclo: string;
}

export interface UpdateCompetenciaDto {
  areaCurricularId?: string;
  nombre?: string;
  descripcion?: string;
  ciclo?: string;
}

export interface FiltroCompetencia {
  areaCurricularId?: string;
  ciclo?: string;
  buscar?: string;
}

export interface AreaCurricular {
  id: string;
  nombre: string;
  descripcion?: string | null;
  vigencia: boolean;
  fechaCreacion?: string;
  fechaModificacion?: string;
  fechaEliminacion?: string | null;
  competencias?: Competencia[];
}

export interface CreateAreaCurricularDto {
  nombre: string;
  descripcion?: string;
  vigencia?: boolean;
}

export interface UpdateAreaCurricularDto {
  nombre?: string;
  descripcion?: string;
  vigencia?: boolean;
}

export interface FiltroAreaCurricular {
  buscar?: string;
  vigencia?: boolean;
}
