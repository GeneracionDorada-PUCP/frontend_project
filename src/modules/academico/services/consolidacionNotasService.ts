import { http } from '@/shared/api/http';
import type { ConsolidacionNotasRespuesta } from '../types/ConsolidacionNotas';

interface ParametrosConsolidacion {
  asignacionCursoId: string;
  periodoAcademicoId: string;
}

async function previsualizar(parametros: ParametrosConsolidacion): Promise<ConsolidacionNotasRespuesta> {
  const respuesta = await http.get<ConsolidacionNotasRespuesta>('/consolidaciones-notas/preview', {
    params: parametros,
  });
  return respuesta.data;
}

async function consultar(parametros: ParametrosConsolidacion): Promise<ConsolidacionNotasRespuesta> {
  const respuesta = await http.get<ConsolidacionNotasRespuesta>('/consolidaciones-notas', {
    params: parametros,
  });
  return respuesta.data;
}

async function guardar(parametros: ParametrosConsolidacion): Promise<ConsolidacionNotasRespuesta> {
  const respuesta = await http.post<ConsolidacionNotasRespuesta>('/consolidaciones-notas/guardar', null, {
    params: parametros,
  });
  return respuesta.data;
}

export const consolidacionNotasService = { previsualizar, consultar, guardar };
