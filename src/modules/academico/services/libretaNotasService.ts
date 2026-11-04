import { http } from '@/shared/api/http';
import type { AnioLibreta, EstudianteLibreta, LibretaNotas } from '../types/LibretaNotas';

async function listarAnios(): Promise<AnioLibreta[]> {
  const { data } = await http.get<AnioLibreta[]>('/libreta-notas/anios');
  return data;
}

async function listarEstudiantes(
  anioEscolarId: string,
  asignacionCursoId?: string,
): Promise<EstudianteLibreta[]> {
  const { data } = await http.get<EstudianteLibreta[]>('/libreta-notas/estudiantes', {
    params: { anioEscolarId, asignacionCursoId },
  });
  return data;
}

async function consultar(matriculaId: string): Promise<LibretaNotas> {
  const { data } = await http.get<LibretaNotas>(`/libreta-notas/matriculas/${matriculaId}`);
  return data;
}

export const libretaNotasService = { listarAnios, listarEstudiantes, consultar };
