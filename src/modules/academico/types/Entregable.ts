export interface Entregable {
  id: string;
  asignacionCursoId: string;
  periodoAcademicoId: string;
  entregablePadreId: string | null;
  nombre: string;
  descripcion: string;
  fechaLimite: string | null;
  peso: number;
  estado: 'PUBLICADO';
}

export type CrearEntregablePayload = Omit<Entregable, 'id' | 'estado'>;

export type DatosFormularioEntregable = Pick<
  CrearEntregablePayload,
  'nombre' | 'descripcion' | 'fechaLimite' | 'peso'
>;
