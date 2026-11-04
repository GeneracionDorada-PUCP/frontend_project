import { http } from '@/shared/api/http';
import type { VerificacionCierreGeneral } from '../types/CierreGeneral';

async function verificar(periodoAcademicoId: string): Promise<VerificacionCierreGeneral> {
  const { data } = await http.get<VerificacionCierreGeneral>(
    `/cierre-general/periodos/${periodoAcademicoId}`,
  );
  return data;
}

async function cerrar(periodoAcademicoId: string): Promise<VerificacionCierreGeneral> {
  const { data } = await http.post<VerificacionCierreGeneral>(
    `/cierre-general/periodos/${periodoAcademicoId}/cerrar`,
  );
  return data;
}

export const cierreGeneralService = { verificar, cerrar };
