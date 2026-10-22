import type {
  CrearEntregablePayload,
  EditarEntregablePayload,
  Entregable,
  ReponderarEntregablesPayload,
} from '../types/Entregable';
import type {
  CrearEntregableApiDto,
  EditarEntregableApiDto,
  EntregableApiDto,
  EstadoEntregableApi,
  ReponderarEntregablesApiDto,
} from '../types/EntregablesApi';

export function mapearEntregableApi(dto: EntregableApiDto): Entregable {
  return {
    id: dto.id,
    asignacionCursoId: dto.asignacionCursoId,
    periodoAcademicoId: dto.periodoAcademicoId,
    entregablePadreId: dto.entregablePadreId ?? null,
    nombre: dto.titulo,
    descripcion: dto.descripcion ?? '',
    fechaLimite: dto.fechaLimite ?? null,
    peso: dto.pesoComponente,
    estado: dto.estado,
  };
}

/** El llamador debe decidir explícitamente entre crear borrador, habilitado o cerrado. */
export function mapearCreacionEntregableApi(
  payload: CrearEntregablePayload,
  estado: EstadoEntregableApi,
): CrearEntregableApiDto {
  const titulo = payload.nombre.trim();
  const descripcion = payload.descripcion.trim();
  if (!titulo || titulo.length > 150)
    throw new Error('El nombre debe tener entre 1 y 150 caracteres.');
  if (!descripcion) throw new Error('La descripción del entregable es obligatoria.');
  return {
    asignacionCursoId: payload.asignacionCursoId,
    periodoAcademicoId: payload.periodoAcademicoId,
    entregablePadreId: payload.entregablePadreId,
    titulo,
    descripcion,
    fechaLimite: payload.fechaLimite || null,
    pesoComponente: payload.peso,
    estado,
  };
}

export function mapearReponderacionApi(
  payload: ReponderarEntregablesPayload,
): ReponderarEntregablesApiDto {
  return {
    asignacionCursoId: payload.asignacionCursoId,
    periodoAcademicoId: payload.periodoAcademicoId,
    items: payload.ponderaciones.map(({ entregableId, peso }) => ({
      id: entregableId,
      pesoComponente: peso,
    })),
  };
}

export function mapearEdicionEntregableApi(
  payload: EditarEntregablePayload,
): EditarEntregableApiDto {
  const titulo = payload.nombre.trim();
  const descripcion = payload.descripcion.trim();
  if (!titulo || titulo.length > 150)
    throw new Error('El nombre debe tener entre 1 y 150 caracteres.');
  if (!descripcion) throw new Error('La descripción del entregable es obligatoria.');
  return {
    titulo,
    descripcion,
    // fechaLimite:null se pierde en el ?? del backend; el alias nulo sí borra la fecha.
    ...(payload.fechaLimite ? { fechaLimite: payload.fechaLimite } : { fecha_limite: null }),
  };
}
