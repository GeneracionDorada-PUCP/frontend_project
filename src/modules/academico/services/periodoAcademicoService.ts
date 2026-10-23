import { entregablesApiService } from './entregablesApiService';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';

// Alcance común de esta iteración. El ID siempre se obtiene del backend para cada año.
const ORDEN_PERIODO_ITERACION = 1;
export class ErrorContextoPeriodo extends Error {}

export interface ContextoPeriodoAcademico {
  periodo: PeriodoAcademicoApiDto;
  puedeEditar: boolean;
  aviso: string | null;
}

export const periodoAcademicoService = {
  async obtenerContexto(
    anioEscolarId: string,
    estadoAnio: string,
  ): Promise<ContextoPeriodoAcademico> {
    const periodos = (await entregablesApiService.listarPeriodos(anioEscolarId)).filter(
      (periodo) => periodo.anioEscolarId === anioEscolarId,
    );
    const candidatos = periodos.filter((periodo) => periodo.orden === ORDEN_PERIODO_ITERACION);
    if (candidatos.length !== 1)
      throw new ErrorContextoPeriodo(
        `No se puede identificar un único Periodo ${ORDEN_PERIODO_ITERACION} para el año escolar de este curso.`,
      );
    const periodo = candidatos[0]!;
    const abiertos = periodos.filter((item) => item.estado === 'ABIERTO');
    if (estadoAnio !== 'ACTIVO')
      return {
        periodo,
        puedeEditar: false,
        aviso: 'El año escolar no está activo. Solo se permite consultar.',
      };
    if (periodo.estado !== 'ABIERTO')
      return {
        periodo,
        puedeEditar: false,
        aviso: `Periodo ${periodo.orden} cerrado. Solo se permite consultar. El equipo debe coordinar su reapertura y el cierre del otro periodo abierto, si existe.`,
      };
    if (abiertos.length !== 1)
      return {
        periodo,
        puedeEditar: false,
        aviso:
          'La configuración no identifica un único periodo abierto para este año. Solo se permite consultar.',
      };
    return { periodo, puedeEditar: true, aviso: null };
  },
};
