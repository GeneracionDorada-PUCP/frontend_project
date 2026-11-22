import { http } from '@/shared/api/http';
import type {
  PeriodoAcademico,
  PeriodoAcademicoConfiguracion,
} from '@/modules/academico/types/PeriodosAcademicos';

async function listar(anioEscolarId: string): Promise<PeriodoAcademico[]> {
  const { data } = await http.get<PeriodoAcademico[]>('/periodo-academico', {
    params: { anioEscolarId },
  });
  return data;
}

async function guardar(
  anioEscolarId: string,
  periodos: PeriodoAcademicoConfiguracion[],
): Promise<PeriodoAcademico[]> {
  const { data } = await http.put<PeriodoAcademico[]>(
    `/periodo-academico/configuracion/${anioEscolarId}`,
    {
      periodos: periodos.map(({ orden, fechaInicio, fechaFin }) => ({
        orden,
        fechaInicio,
        fechaFin,
      })),
    },
  );
  return data;
}

export const periodosConfiguracionService = { listar, guardar };
