import type { AsignacionDocente } from './Calificaciones';

export type EstadoEntregableApi = 'BORRADOR' | 'HABILITADO' | 'CERRADO';

/** DTO de lectura: admite nulos legados que el backend local todavía devuelve. */
export interface EntregableApiDto {
  id: string;
  asignacionCursoId: string;
  periodoAcademicoId: string;
  entregablePadreId?: string | null;
  titulo: string;
  descripcion?: string | null;
  fechaLimite?: string | null;
  pesoComponente: number;
  estado: EstadoEntregableApi;
  fechaEliminacion?: string | null;
}

/** Contrato objetivo de apis.md: el backend local aún exige fechaLimite. */
export interface CrearEntregableApiDto {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  titulo: string;
  descripcion: string;
  entregablePadreId?: string | null;
  fechaLimite?: string | null;
  pesoComponente: number;
  estado: EstadoEntregableApi;
}

export interface ReponderarEntregablesApiDto {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  items: Array<{ id: string; pesoComponente: number }>;
}

export interface ResumenPonderacionesApiDto {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  totalPesoPadres: number;
  cantidadEntregables: number;
  formulaTexto: string;
  entregables: Array<{
    id: string;
    titulo: string;
    pesoComponente: number;
    porcentajeRelativo: number;
    esPadre: boolean;
  }>;
}

export interface AsignacionDocenteApiDto extends AsignacionDocente {
  // Presentes en apis.md, ausentes de la entidad del backend local. No se inventan valores.
  areaCurricular?: string;
  estudiantesMatriculados?: number;
}

export interface FiltrosAsignacionesDocenteApiDto {
  anioEscolarId?: string;
  periodoAcademicoId?: string;
}

export interface PeriodoAcademicoApiDto {
  id: string;
  anioEscolarId: string;
  orden: number;
  estado: 'ABIERTO' | 'CERRADO';
  fechaInicio: string;
  fechaFin: string;
  fechaCierre?: string | null;
}
