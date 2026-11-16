import type { Entregable, ReponderarEntregablesPayload } from '../types/Entregable';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';

export function esPesoValido(peso: number): boolean {
  return Number.isInteger(peso) && peso >= 0 && peso <= 100;
}

/** Valida el lote completo antes de modificar cualquier entregable. */
export function validarReponderacion(
  entregables: Entregable[],
  payload: ReponderarEntregablesPayload,
  estadoPeriodo: PeriodoAcademicoApiDto['estado'] | null,
): void {
  if (estadoPeriodo !== 'ABIERTO' && estadoPeriodo !== 'POR_ABRIR') {
    throw new Error('Solo se pueden modificar ponderaciones de un periodo activo o por abrir.');
  }

  const raices = entregables.filter(
    (entregable) =>
      entregable.entregablePadreId === null &&
      entregable.asignacionCursoId === payload.asignacionCursoId &&
      entregable.periodoAcademicoId === payload.periodoAcademicoId,
  );
  const ids = new Set(payload.ponderaciones.map((ponderacion) => ponderacion.entregableId));

  if (
    raices.length === 0 ||
    payload.ponderaciones.length !== raices.length ||
    ids.size !== raices.length ||
    raices.some((entregable) => !ids.has(entregable.id))
  ) {
    throw new Error('Debes enviar todos los entregables raíz del curso y periodo seleccionados.');
  }

  if (payload.ponderaciones.some((ponderacion) => !esPesoValido(ponderacion.peso))) {
    throw new Error('Todos los pesos deben ser números entre 0 y 100.');
  }
}
