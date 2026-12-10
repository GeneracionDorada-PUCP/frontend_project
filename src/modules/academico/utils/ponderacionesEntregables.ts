import type { Entregable, ReponderarEntregablesPayload } from '../types/Entregable';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';

export interface FilaPonderacionJerarquica {
  id: string;
  padreId: string | null;
  nivel: number;
  indiceRaiz: number | null;
  nombre: string;
  estado: Entregable['estado'];
  anterior: number;
  nuevo: string;
}

export function esPesoValido(peso: number): boolean {
  return Number.isInteger(peso) && peso >= 0 && peso <= 100;
}

/** Ordena entregables en recorrido preorden conservando su profundidad para editar pesos por nivel. */
export function construirFilasPonderacion(
  entregables: Entregable[],
): FilaPonderacionJerarquica[] {
  const porId = new Set(entregables.map((e) => e.id));
  const hijosPorPadre = new Map<string | null, Entregable[]>();
  for (const entregable of entregables) {
    const clave =
      entregable.entregablePadreId && porId.has(entregable.entregablePadreId)
        ? entregable.entregablePadreId
        : null;
    const lista = hijosPorPadre.get(clave) ?? [];
    lista.push(entregable);
    hijosPorPadre.set(clave, lista);
  }

  const filas: FilaPonderacionJerarquica[] = [];
  let contadorRaiz = 0;
  const recorrer = (padreId: string | null, nivel: number): void => {
    for (const item of hijosPorPadre.get(padreId) ?? []) {
      const indiceRaiz = nivel === 0 ? ++contadorRaiz : null;
      filas.push({
        id: item.id,
        padreId,
        nivel,
        indiceRaiz,
        nombre: item.nombre,
        estado: item.estado,
        anterior: item.peso,
        nuevo: String(item.peso),
      });
      recorrer(item.id, nivel + 1);
    }
  };
  recorrer(null, 0);
  return filas;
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

  const delContexto = entregables.filter(
    (entregable) =>
      entregable.asignacionCursoId === payload.asignacionCursoId &&
      entregable.periodoAcademicoId === payload.periodoAcademicoId,
  );
  const idsContexto = new Set(delContexto.map((entregable) => entregable.id));
  const raices = delContexto.filter((entregable) => entregable.entregablePadreId === null);
  const ids = new Set(payload.ponderaciones.map((ponderacion) => ponderacion.entregableId));

  if (
    raices.length === 0 ||
    ids.size !== payload.ponderaciones.length ||
    payload.ponderaciones.some((ponderacion) => !idsContexto.has(ponderacion.entregableId)) ||
    raices.some((entregable) => !ids.has(entregable.id))
  ) {
    throw new Error('Debes enviar todos los entregables raíz del curso y periodo seleccionados.');
  }

  if (payload.ponderaciones.some((ponderacion) => !esPesoValido(ponderacion.peso))) {
    throw new Error('Todos los pesos deben ser números entre 0 y 100.');
  }
}
