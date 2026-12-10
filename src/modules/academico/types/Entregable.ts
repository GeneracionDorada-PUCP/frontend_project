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
  /** Todas las competencias que evalúa; la primera es `competenciaId`, la principal. */
  competenciasIds?: string[];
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
  'nombre' | 'descripcion' | 'fechaLimite' | 'competenciaId' | 'competenciasIds'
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
  'nombre' | 'descripcion' | 'fechaLimite' | 'peso' | 'competenciaId' | 'competenciasIds'
> & {
  /** Tipo de entregable existente (entregable raíz que agrupa a otros) donde se registra. */
  tipoId?: string | null;
  /** Tipo de entregable que se crea junto con este. */
  tipoNuevo?: { nombre: string; peso: number };
};

/** Tipo de entregable (Prácticas, Exámenes...): entregable raíz que agrupa a los de su clase. */
export interface TipoEntregable {
  id: string;
  nombre: string;
  /** Falso si ya se publicó: su estructura está bloqueada y no admite más entregables. */
  disponible: boolean;
  competenciaId?: string | null;
  competenciaNombre?: string | null;
}

export interface CompetenciaCurso {
  id: string;
  nombre: string;
  descripcion?: string | null;
  areaCurricularId?: string;
  ciclo?: string;
}
