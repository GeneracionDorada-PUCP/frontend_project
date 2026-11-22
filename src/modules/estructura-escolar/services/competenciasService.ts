import { http } from '@/shared/api/http';
import type {
  Competencia,
  CreateCompetenciaDto,
  FiltroCompetencia,
  UpdateCompetenciaDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';

/**
 * Consulta la lista de competencias curriculares de la malla MINEDU.
 * Permite filtrar por área curricular, ciclo educativo y término de búsqueda.
 */
async function listar(filtro?: FiltroCompetencia): Promise<Competencia[]> {
  const parametros: Record<string, string> = {};

  if (filtro?.areaCurricularId) {
    parametros.areaCurricularId = filtro.areaCurricularId;
  }
  if (filtro?.ciclo) {
    parametros.ciclo = filtro.ciclo;
  }
  if (filtro?.buscar && filtro.buscar.trim().length > 0) {
    parametros.buscar = filtro.buscar.trim();
  }

  const respuesta = await http.get<Competencia[]>('/competencia', {
    params: parametros,
  });
  return respuesta.data;
}

/**
 * Obtiene el detalle de una competencia por su identificador UUID.
 */
async function obtenerPorId(id: string): Promise<Competencia> {
  const respuesta = await http.get<Competencia>(`/competencia/${id}`);
  return respuesta.data;
}

/**
 * Registra una nueva competencia curricular asociada a un área curricular.
 */
async function crear(dto: CreateCompetenciaDto): Promise<Competencia> {
  const respuesta = await http.post<Competencia>('/competencia', dto);
  return respuesta.data;
}

/**
 * Actualiza los datos de una competencia curricular.
 */
async function actualizar(
  id: string,
  dto: UpdateCompetenciaDto,
): Promise<Competencia> {
  const respuesta = await http.patch<Competencia>(`/competencia/${id}`, dto);
  return respuesta.data;
}

/**
 * Realiza el borrado lógico de una competencia curricular.
 */
async function eliminar(id: string): Promise<Competencia> {
  const respuesta = await http.delete<Competencia>(`/competencia/${id}`);
  return respuesta.data;
}

export const competenciasService = {
  listar,
  obtenerPorId,
  crear,
  actualizar,
  eliminar,
};
