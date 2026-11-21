import { http, TIEMPO_OPERACION_ACADEMICA_MS } from '@/shared/api/http';
import type {
  ConsolidacionAnualGuardada,
  ConsolidacionAnualRespuesta,
} from '../types/ConsolidacionAnual';

async function previsualizar(anioEscolarId: string, seccionGradoAnioId?: string) {
  const { data } = await http.get<ConsolidacionAnualRespuesta>(
    `/consolidacion-anual/${anioEscolarId}`,
    { params: { seccionGradoAnioId } },
  );
  return data;
}

async function consolidar(anioEscolarId: string) {
  const { data } = await http.post<ConsolidacionAnualGuardada>(
    `/consolidacion-anual/${anioEscolarId}/consolidar`,
    undefined,
    { timeout: TIEMPO_OPERACION_ACADEMICA_MS },
  );
  return data;
}

export const consolidacionAnualService = { previsualizar, consolidar };
