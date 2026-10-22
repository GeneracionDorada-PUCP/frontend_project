export interface Entregable {
  id: string;
  asignacionCursoId: string;
  periodoAcademicoId: string;
  entregablePadreId: string | null;
  nombre: string;
  descripcion: string;
  fechaLimite: string | null;
  peso: number;
  estado: 'BORRADOR' | 'PUBLICADO' | 'CERRADO';
}

export type CrearEntregablePayload = Omit<Entregable, 'id' | 'estado'>;

export interface PonderacionEntregable {
  entregableId: string;
  peso: number;
}

/** Contrato provisional para la futura operación PATCH /entregable/reponderar. */
export interface ReponderarEntregablesPayload {
  asignacionCursoId: string;
  periodoAcademicoId: string;
  ponderaciones: PonderacionEntregable[];
}

export type DatosFormularioEntregable = Pick<
  CrearEntregablePayload,
  'nombre' | 'descripcion' | 'fechaLimite' | 'peso'
>;
