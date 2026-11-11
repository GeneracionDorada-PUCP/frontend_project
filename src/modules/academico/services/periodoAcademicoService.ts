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
  async listarPeriodos(anioEscolarId: string): Promise<PeriodoAcademicoApiDto[]> {
    const periodos = await entregablesApiService.listarPeriodos(anioEscolarId);
    return periodos
      .filter((periodo) => periodo.anioEscolarId === anioEscolarId)
      .sort((a, b) => a.orden - b.orden);
  },

  async obtenerContexto(
    anioEscolarId: string,
    estadoAnio: string,
    periodoIdOOrden?: string | number,
  ): Promise<ContextoPeriodoAcademico> {
    const periodos = (await entregablesApiService.listarPeriodos(anioEscolarId)).filter(
      (periodo) => periodo.anioEscolarId === anioEscolarId,
    );
    let periodo: PeriodoAcademicoApiDto | undefined;

    if (typeof periodoIdOOrden === 'string' && periodoIdOOrden) {
      periodo = periodos.find((p) => p.id === periodoIdOOrden);
      if (!periodo) {
        throw new ErrorContextoPeriodo(
          'No se puede identificar el periodo académico seleccionado.',
        );
      }
    } else if (typeof periodoIdOOrden === 'number') {
      periodo = periodos.find((p) => p.orden === periodoIdOOrden);
      if (!periodo) {
        throw new ErrorContextoPeriodo(
          `No se puede identificar un único Periodo ${periodoIdOOrden} para el año escolar de este curso.`,
        );
      }
    } else {
      const candidatos = periodos.filter((p) => p.orden === ORDEN_PERIODO_ITERACION);
      if (candidatos.length !== 1) {
        throw new ErrorContextoPeriodo(
          `No se puede identificar un único Periodo ${ORDEN_PERIODO_ITERACION} para el año escolar de este curso.`,
        );
      }
      periodo = candidatos[0]!;
    }

    const abiertos = periodos.filter((item) => item.estado === 'ABIERTO');
    if (estadoAnio !== 'ACTIVO') {
      return {
        periodo,
        puedeEditar: false,
        aviso: 'El año escolar no está activo. Solo se permite consultar.',
      };
    }
    if (periodo.estado === 'CERRADO') {
      return {
        periodo,
        puedeEditar: false,
        aviso: `Periodo ${periodo.orden} cerrado. Solo se permite consultar. El equipo debe coordinar su reapertura y el cierre del otro periodo abierto, si existe.`,
      };
    }
    if (periodo.estado === 'POR_ABRIR') {
      return {
        periodo,
        puedeEditar: true,
        aviso: null,
      };
    }
    if (periodo.estado !== 'ABIERTO') {
      return {
        periodo,
        puedeEditar: false,
        aviso: `Periodo ${periodo.orden} no disponible para edición. Solo se permite consultar.`,
      };
    }
    if (!periodoIdOOrden && abiertos.length !== 1) {
      return {
        periodo,
        puedeEditar: false,
        aviso:
          'La configuración no identifica un único periodo abierto para este año. Solo se permite consultar.',
      };
    }
    return { periodo, puedeEditar: true, aviso: null };
  },
};
