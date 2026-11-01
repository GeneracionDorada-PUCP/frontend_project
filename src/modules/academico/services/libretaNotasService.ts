import { http } from '@/shared/api/http';
import type { AnioLibreta, ConsultaLibreta, CursoOpcionLibreta, EstudianteLibreta } from '../types/LibretaNotas';

async function listarAnios(): Promise<AnioLibreta[]> {
  return (await http.get<AnioLibreta[]>('/libreta-notas/anios')).data;
}
async function listarEstudiantes(anioId: string): Promise<EstudianteLibreta[]> {
  return (await http.get<EstudianteLibreta[]>(`/libreta-notas/estudiantes?anioEscolarId=${encodeURIComponent(anioId)}`)).data;
}
async function listarCursos(anioId: string): Promise<CursoOpcionLibreta[]> {
  return (await http.get<CursoOpcionLibreta[]>(`/libreta-notas/cursos?anioEscolarId=${encodeURIComponent(anioId)}`)).data;
}
async function listarAlumnosCurso(anioId: string, asignacionCursoId: string): Promise<EstudianteLibreta[]> {
  const params = new URLSearchParams({ anioEscolarId: anioId, asignacionCursoId });
  return (await http.get<EstudianteLibreta[]>(`/libreta-notas/estudiantes?${params.toString()}`)).data;
}
async function consultar(anioId: string, matriculaId: string): Promise<ConsultaLibreta> {
  return (await http.get<ConsultaLibreta>(`/libreta-notas/${anioId}/estudiantes/${matriculaId}`)).data;
}
export const libretaNotasService = { listarAnios, listarCursos, listarEstudiantes, listarAlumnosCurso, consultar };
