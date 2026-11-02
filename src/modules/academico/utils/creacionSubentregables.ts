import type { Entregable } from '../types/Entregable';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';

/** Regla de interfaz y store; no sustituye las validaciones pendientes en POST /entregable. */
export function restriccionCrearSubentregable(
  padre: Entregable | undefined,
  contexto: {
    asignacionCursoId: string;
    periodoAcademicoId: string;
    estadoPeriodo: PeriodoAcademicoApiDto['estado'] | null;
  },
): string | null {
  if (
    !padre ||
    padre.asignacionCursoId !== contexto.asignacionCursoId ||
    padre.periodoAcademicoId !== contexto.periodoAcademicoId
  ) {
    return 'El padre no está disponible en el curso y periodo seleccionados.';
  }
  if (contexto.estadoPeriodo !== 'ABIERTO' && contexto.estadoPeriodo !== 'POR_ABRIR')
    return 'Solo se pueden agregar subentregables en un periodo abierto o por abrir.';
  if (padre.estado !== 'BORRADOR')
    return 'Solo se pueden agregar subentregables a un padre en Borrador.';
  if (padre.competenciaId === undefined)
    return 'No se pudo verificar la competencia del padre. Actualiza el listado antes de continuar.';
  if (padre.competenciaId !== null)
    return 'Este entregable tiene una competencia asociada. Las competencias solo pueden vincularse a hojas.';
  return null;
}
