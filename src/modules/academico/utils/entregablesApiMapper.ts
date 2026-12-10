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
import { esPesoValido } from './ponderacionesEntregables';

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
    ...(dto.entregablePadreId === undefined ? { jerarquiaVerificable: false } : {}),
    ...(dto.subEntregables
      ? {
          hijosActivosIds: dto.subEntregables
            .filter((e) => e.fechaEliminacion === null || e.fechaEliminacion === undefined)
            .map((e) => e.id),
        }
      : {}),
    ...(dto.competenciaId !== undefined ? { competenciaId: dto.competenciaId } : {}),
    ...(dto.competenciasIds ? { competenciasIds: dto.competenciasIds } : {}),
  };
}

/** Conserva el orden plano del servidor y usa las relaciones anidadas solo como complemento. */
export function mapearListadoEntregablesApi(
  datos: EntregableApiDto[],
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Entregable[] {
  const registros = new Map<string, EntregableApiDto>();
  for (const dto of datos) {
    if (!registros.has(dto.id)) {
      registros.set(dto.id, dto);
    }
  }
  const visitados = new WeakSet<EntregableApiDto>();
  const pendientes = datos.map((dto) => ({ dto, padreId: null as string | null })).reverse();
  while (pendientes.length) {
    const { dto, padreId } = pendientes.pop()!;
    if (
      dto.asignacionCursoId !== asignacionCursoId ||
      dto.periodoAcademicoId !== periodoAcademicoId ||
      (dto.fechaEliminacion !== null && dto.fechaEliminacion !== undefined)
    ) {
      continue;
    }
    const existente = registros.get(dto.id);
    // Una copia anidada no debe reactivar ni cambiar de contexto un registro canónico.
    if (
      existente &&
      ((existente.fechaEliminacion !== null && existente.fechaEliminacion !== undefined) ||
        existente.asignacionCursoId !== asignacionCursoId ||
        existente.periodoAcademicoId !== periodoAcademicoId)
    ) {
      continue;
    }
    if (
      padreId &&
      (dto.id === padreId ||
        (dto.entregablePadreId !== undefined && dto.entregablePadreId !== padreId) ||
        (existente?.entregablePadreId !== undefined && existente.entregablePadreId !== padreId))
    ) {
      throw new Error(
        'No se pudo visualizar la jerarquía: una relación entre padre e hijo es inválida.',
      );
    }
    if (padreId && existente && existente.entregablePadreId === undefined) {
      registros.set(dto.id, { ...existente, entregablePadreId: padreId });
    }
    if (visitados.has(dto)) {
      continue;
    }
    visitados.add(dto);
    if (!registros.has(dto.id)) {
      registros.set(dto.id, { ...dto, entregablePadreId: dto.entregablePadreId ?? padreId });
    }
    for (let i = (dto.subEntregables?.length ?? 0) - 1; i >= 0; i--) {
      pendientes.push({ dto: dto.subEntregables![i]!, padreId: dto.id });
    }
  }
  return [...registros.values()]
    .filter(
      (dto) =>
        dto.asignacionCursoId === asignacionCursoId &&
        dto.periodoAcademicoId === periodoAcademicoId &&
        (dto.fechaEliminacion === null || dto.fechaEliminacion === undefined),
    )
    .map(mapearEntregableApi);
}

/** El llamador debe decidir explícitamente entre crear borrador, habilitado o cerrado. */
export function mapearCreacionEntregableApi(
  payload: CrearEntregablePayload,
  estado: EstadoEntregableApi,
): CrearEntregableApiDto {
  const titulo = payload.nombre.trim();
  const descripcion = payload.descripcion.trim();
  if (!titulo || titulo.length > 150) {
    throw new Error('El nombre debe tener entre 1 y 150 caracteres.');
  }
  if (!descripcion) {
    throw new Error('La descripción del entregable es obligatoria.');
  }
  if (!esPesoValido(payload.peso)) {
    throw new Error('El peso debe ser un número entre 0 y 100.');
  }
  return {
    asignacionCursoId: payload.asignacionCursoId,
    periodoAcademicoId: payload.periodoAcademicoId,
    entregablePadreId: payload.entregablePadreId,
    titulo,
    descripcion,
    fechaLimite: payload.fechaLimite || null,
    pesoComponente: payload.peso,
    estado,
    ...(payload.competenciaId ? { competenciaId: payload.competenciaId } : {}),
    ...(payload.competenciasIds?.length ? { competenciasIds: payload.competenciasIds } : {}),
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
  if (!titulo || titulo.length > 150) {
    throw new Error('El nombre debe tener entre 1 y 150 caracteres.');
  }
  if (!descripcion) {
    throw new Error('La descripción del entregable es obligatoria.');
  }
  return {
    titulo,
    descripcion,
    ...(payload.peso !== undefined ? { pesoComponente: payload.peso } : {}),
    // fechaLimite:null se pierde en el ?? del backend; el alias nulo sí borra la fecha.
    ...(payload.fechaLimite ? { fechaLimite: payload.fechaLimite } : { fecha_limite: null }),
    ...(payload.competenciaId !== undefined
      ? { competenciaId: payload.competenciaId || null }
      : {}),
    ...(payload.competenciasIds ? { competenciasIds: payload.competenciasIds } : {}),
  };
}
