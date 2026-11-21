import { http } from '@/shared/api/http';
import type {
  AnioLibreta,
  EstudianteLibreta,
  LibretaNotas,
  SeccionLibreta,
} from '../types/LibretaNotas';

async function listarAnios(): Promise<AnioLibreta[]> {
  const { data } = await http.get<AnioLibreta[]>('/libreta-notas/anios');
  return data;
}

async function listarEstudiantes(
  anioEscolarId: string,
  asignacionCursoId?: string,
  seccionGradoAnioId?: string,
): Promise<EstudianteLibreta[]> {
  const { data } = await http.get<EstudianteLibreta[]>('/libreta-notas/estudiantes', {
    params: { anioEscolarId, asignacionCursoId, seccionGradoAnioId },
  });
  return data;
}

async function listarSecciones(anioEscolarId: string): Promise<SeccionLibreta[]> {
  const { data } = await http.get<SeccionLibreta[]>('/libreta-notas/secciones', {
    params: { anioEscolarId },
  });
  return data;
}

async function consultar(matriculaId: string, asignacionCursoId?: string): Promise<LibretaNotas> {
  const { data } = await http.get<LibretaNotas>(`/libreta-notas/matriculas/${matriculaId}`, {
    params: { asignacionCursoId },
  });
  return data;
}

export const libretaNotasService = { listarAnios, listarSecciones, listarEstudiantes, consultar };
