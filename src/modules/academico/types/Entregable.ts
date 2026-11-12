export interface Entregable {
  id: string;
  asignacionCursoId: string;
  periodoAcademicoId: string;
  entregablePadreId: string | null;
  nombre: string;
  descripcion: string;
  fechaLimite: string | null;
  peso: number;
  estado: 'BORRADOR' | 'HABILITADO' | 'CERRADO';
  /** undefined indica que la API no permitió verificar esta asociación. */
  competenciaId?: string | null;
  /** False si la respuesta no identifica de forma explícita su padre o raíz. */
  jerarquiaVerificable?: boolean;
  /** Referencias de hijos activos declaradas por el servidor, para detectar respuestas incompletas. */
  hijosActivosIds?: string[];
}

export type CrearEntregablePayload = Omit<Entregable, 'id' | 'estado'>;

export interface ContextoPadreEntregable {
  id?: string;
  nombre: string;
  nivelHijo: number;
  competenciaId?: string | null;
  competenciaNombre?: string | null;
}

export type EditarEntregablePayload = Pick<
  Entregable,
  'nombre' | 'descripcion' | 'fechaLimite' | 'competenciaId'
> & {
  peso?: number;
};

export interface PonderacionEntregable {
  entregableId: string;
  peso: number;
}

/** Modelo de la UI; el adaptador HTTP lo convierte al DTO con items. */
export interface ReponderarEntregablesPayload {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  ponderaciones: PonderacionEntregable[];
}

export type DatosFormularioEntregable = Pick<
  Entregable,
  'nombre' | 'descripcion' | 'fechaLimite' | 'peso' | 'competenciaId'
>;

export interface CompetenciaCurso {
  id: string;
  nombre: string;
  descripcion?: string | null;
  areaCurricularId?: string;
  ciclo?: string;
}
