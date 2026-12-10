import type { AsignacionDocente } from './Calificaciones';

export type EstadoEntregableApi = 'BORRADOR' | 'HABILITADO' | 'CERRADO';

/** DTO de lectura: admite nulos legados que el backend local todavía devuelve. */
export interface EntregableApiDto {
  id: string;
  asignacionCursoId: string;
  periodoAcademicoId: string;
  entregablePadreId?: string | null;
  competenciaId?: string | null;
  competenciasIds?: string[];
  titulo: string;
  descripcion?: string | null;
  fechaLimite?: string | null;
  pesoComponente: number;
  estado: EstadoEntregableApi;
  fechaEliminacion?: string | null;
  /** Relación de lectura ya devuelta por EntregableEntity; no siempre está expandida. */
  subEntregables?: EntregableApiDto[];
}

/** Contrato de creación: descripción obligatoria y fecha límite opcional. */
export interface CrearEntregableApiDto {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  titulo: string;
  descripcion: string;
  entregablePadreId?: string | null;
  competenciaId?: string | null;
  competenciasIds?: string[];
  fechaLimite?: string | null;
  pesoComponente: number;
  estado: EstadoEntregableApi;
}

export interface ReponderarEntregablesApiDto {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  items: Array<{ id: string; pesoComponente: number }>;
}

/** Subconjunto pedagógico de UpdateEntregableDto; no cambia estado ni contexto. */
export interface EditarEntregableApiDto {
  titulo: string;
  descripcion: string;
  pesoComponente?: number;
  fechaLimite?: string;
  // El servicio actual de NestJS solo conserva el null explícito mediante este alias.
  fecha_limite?: null;
  competenciaId?: string | null;
  competenciasIds?: string[];
}

export interface CompetenciaApiDto {
  id: string;
  nombre: string;
  descripcion?: string | null;
  areaCurricularId?: string;
  ciclo?: string;
}

export interface PonderacionSubentregableApiDto {
  id: string;
  titulo: string;
  pesoComponente: number;
  porcentajeEnPadre: number;
  porcentajeEfectivoCurso: number;
  subEntregables?: PonderacionSubentregableApiDto[];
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
    subEntregables?: PonderacionSubentregableApiDto[];
  }>;
}

export interface AsignacionDocenteApiDto extends AsignacionDocente {
  // Opcionales en DocenteAsignacionEntity. Aforo no equivale a matrícula.
  areaCurricular?: string;
  estudiantesMatriculados?: number;
}

export interface FiltrosAsignacionesDocenteApiDto {
  anioEscolarId?: string;
  periodoAcademicoId?: string;
}

export interface CursoAsignado {
  id: string;
  nombre: string;
  areaCurricular?: string;
  grado: string;
  seccion: string;
  estudiantesMatriculados?: number;
  anioEscolarId: string;
  anioEscolar: number;
  estadoAnioEscolar?: string;
}

export interface PeriodoAcademicoApiDto {
  id: string;
  anioEscolarId: string;
  orden: number;
  estado: 'ABIERTO' | 'CERRADO' | 'POR_ABRIR';
  fechaInicio: string;
  fechaFin: string;
  fechaCierre?: string | null;
}

export interface AdvertenciaCoberturaCompetenciaApiDto {
  competenciaId: string;
  competenciaNombre: string;
  estudiantesAfectados: number;
  totalEstudiantes: number;
  periodosConResultadoMinimo: number;
  periodosFaltantes: number;
  mensaje: string;
}

export interface AdvertenciasCoberturaMinimaApiDto {
  aplica: boolean;
  periodoOrden: number;
  totalPeriodos: number;
  advertencias: AdvertenciaCoberturaCompetenciaApiDto[];
}
