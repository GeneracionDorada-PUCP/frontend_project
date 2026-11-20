export interface GradoComponente {
  id: string;
  nombre: string;
}

export interface CompetenciaComponente {
  id: string;
  nombre: string;
}

/** Componente curricular tal como lo devuelve `GET /componente-curricular`. */
export interface ComponenteCurricular {
  id: string;
  nombre: string;
  codigo: string;
  anioInicio?: number;
  anioFin?: number | null;
  areaCurricularId?: string | null;
  areaCurricular?: { id: string; nombre: string };
  horasSemanas?: number | null;
  descripcion?: string | null;
  grados: GradoComponente[];
  competencias: CompetenciaComponente[];
}

/** Cuerpo de `POST /componente-curricular`. Coincide con `CreateComponenteCurricularDto`. */
export interface CreateComponenteCurricularDto {
  nombre: string;
  codigo: string;
  gradoIds: string[];
  /** Es opcional: un componente como Tutoría no reporta a un área del MINEDU. */
  areaCurricularId?: string | null;
  descripcion?: string | null;
  horasSemanas: number;
  anioEscolarId: string;
}

export type ComponenteCurricularFormularioDto = Omit<
  CreateComponenteCurricularDto,
  'anioEscolarId'
>;

/** Cuerpo de `PATCH /componente-curricular/:id`. Todos los campos son opcionales. */
export type UpdateComponenteCurricularDto = Partial<CreateComponenteCurricularDto>;
