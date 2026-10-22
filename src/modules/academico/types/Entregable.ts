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
}

export type CrearEntregablePayload = Omit<Entregable, 'id' | 'estado'>;

export type EditarEntregablePayload = Pick<Entregable, 'nombre' | 'descripcion' | 'fechaLimite'>;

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
  CrearEntregablePayload,
  'nombre' | 'descripcion' | 'fechaLimite' | 'peso'
>;
