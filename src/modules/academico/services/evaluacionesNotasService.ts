import { http } from '@/shared/api/http';
import type {
  AnioDocente,
  CoberturaCurso,
  HojaCursoNotas,
  ResumenCursoNotas,
} from '../types/EvaluacionesNotas';

async function listarAnios(): Promise<AnioDocente[]> {
  const { data } =
    await http.get<Array<{ id: string; anio: number; activo: string }>>('/anio-escolar');
  return data.map((item) => ({
    id: item.id,
    anio: item.anio,
    estado: item.activo,
  }));
}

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

export const evaluacionesNotasService = {
  listarAnios,
  resumirCursos,
  listarHojas,
  consultarCobertura,
};
