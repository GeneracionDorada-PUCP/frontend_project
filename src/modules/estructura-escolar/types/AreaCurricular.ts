/**
 * Tipos para la gestión del catálogo de Áreas Curriculares del MINEDU.
 */

export interface AreaCurricular {
  id: string;
  nombre: string;
  descripcion?: string | null;
  vigencia: boolean;
  fechaCreacion?: string;
  fechaModificacion?: string;
  fechaEliminacion?: string | null;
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
