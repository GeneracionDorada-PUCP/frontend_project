import { http, TIEMPO_OPERACION_ACADEMICA_MS } from '@/shared/api/http';
import type { VerificacionCierreGeneral } from '../types/CierreGeneral';

async function verificar(
  periodoAcademicoId: string,
  seccionGradoAnioId?: string,
): Promise<VerificacionCierreGeneral> {
  const { data } = await http.get<VerificacionCierreGeneral>(
    `/cierre-general/periodos/${periodoAcademicoId}`,
    { params: { seccionGradoAnioId } },
  );
  return data;
}

async function cerrar(periodoAcademicoId: string): Promise<VerificacionCierreGeneral> {
  const { data } = await http.post<VerificacionCierreGeneral>(
    `/cierre-general/periodos/${periodoAcademicoId}/cerrar`,
    undefined,
    { timeout: TIEMPO_OPERACION_ACADEMICA_MS },
  );
  return data;
}

async function abrir(periodoAcademicoId: string): Promise<void> {
  await http.post(`/cierre-general/periodos/${periodoAcademicoId}/abrir`);
}

export const cierreGeneralService = { verificar, cerrar, abrir };
