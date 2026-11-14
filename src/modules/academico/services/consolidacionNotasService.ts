import { http } from '@/shared/api/http';
import type {
  ConsolidacionNotasRespuesta,
  ValidacionCompetenciaEstudiantePayload,
} from '../types/ConsolidacionNotas';

interface ParametrosConsolidacion {
  asignacionCursoId: string;
  periodoAcademicoId: string;
}

async function previsualizar(
  parametros: ParametrosConsolidacion,
): Promise<ConsolidacionNotasRespuesta> {
  const respuesta = await http.get<ConsolidacionNotasRespuesta>('/consolidaciones-notas/preview', {
    params: parametros,
  });
  return respuesta.data;
}

async function consultar(
  parametrosOAsignacionId: ParametrosConsolidacion | string,
  periodoId?: string,
): Promise<ConsolidacionNotasRespuesta> {
  const params =
    typeof parametrosOAsignacionId === 'string'
      ? { asignacionCursoId: parametrosOAsignacionId, periodoAcademicoId: periodoId ?? '' }
      : parametrosOAsignacionId;
  const respuesta = await http.get<ConsolidacionNotasRespuesta>('/consolidaciones-notas', {
    params,
  });
  return respuesta.data;
}

<<<<<<< HEAD
async function guardar(parametros: ParametrosConsolidacion): Promise<ConsolidacionNotasRespuesta> {
  const respuesta = await http.post<ConsolidacionNotasRespuesta>('/consolidaciones-notas/guardar', {}, {
    params: parametros,
  });
=======
async function guardar(
  parametros: ParametrosConsolidacion,
  validaciones?: ValidacionCompetenciaEstudiantePayload[],
): Promise<ConsolidacionNotasRespuesta> {
  const respuesta = await http.post<ConsolidacionNotasRespuesta>(
    '/consolidaciones-notas/guardar',
    validaciones && validaciones.length > 0 ? { validaciones } : {},
    {
      params: parametros,
    },
  );
>>>>>>> develop
  return respuesta.data;
}

export const consolidacionNotasService = { previsualizar, consultar, guardar };
