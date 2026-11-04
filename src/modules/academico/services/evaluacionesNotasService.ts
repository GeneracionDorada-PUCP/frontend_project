import { http } from '@/shared/api/http';
import type { CoberturaCurso, HojaCursoNotas, ResumenCursoNotas } from '../types/EvaluacionesNotas';

async function resumirCursos(
  anioEscolarId: string,
  periodoAcademicoId: string,
): Promise<ResumenCursoNotas[]> {
  const { data } = await http.get<ResumenCursoNotas[]>('/calificaciones/docente/resumen-cursos', {
    params: { anioEscolarId, periodoAcademicoId },
  });
  return data;
}

async function listarHojas(
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Promise<HojaCursoNotas[]> {
  const { data } = await http.get<HojaCursoNotas[]>(
    `/calificaciones/docente/cursos/${asignacionCursoId}/periodos/${periodoAcademicoId}/hojas`,
  );
  return data;
}

async function consultarCobertura(
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Promise<CoberturaCurso> {
  const { data } = await http.get<CoberturaCurso>('/entregable/cobertura', {
    params: { asignacionCursoId, periodoAcademicoId },
  });
  return data;
}

export const evaluacionesNotasService = { resumirCursos, listarHojas, consultarCobertura };
