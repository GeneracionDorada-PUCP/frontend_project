import { http } from '@/shared/api/http';
import type {
  AreaCurricular,
  CreateAreaCurricularDto,
  FiltroAreaCurricular,
  UpdateAreaCurricularDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';

/**
 * Consulta la lista de áreas curriculares de la malla MINEDU.
 * Permite filtrar por texto de búsqueda y por estado de vigencia.
 */
async function listar(filtro?: FiltroAreaCurricular): Promise<AreaCurricular[]> {
  const parametros: Record<string, string | boolean> = {};

  if (filtro?.buscar && filtro.buscar.trim().length > 0) {
    parametros.buscar = filtro.buscar.trim();
  }

  if (filtro?.vigencia !== undefined) {
    parametros.vigencia = filtro.vigencia;
  }

  const respuesta = await http.get<AreaCurricular[]>('/area-curricular', {
    params: parametros,
  });
  return respuesta.data;
}

/**
 * Obtiene el detalle de un área curricular específica por su identificador UUID.
 */
async function obtenerPorId(id: string): Promise<AreaCurricular> {
  const respuesta = await http.get<AreaCurricular>(`/area-curricular/${id}`);
  return respuesta.data;
}

/**
 * Registra una nueva área curricular en el catálogo oficial de la institución.
 */
async function crear(dto: CreateAreaCurricularDto): Promise<AreaCurricular> {
  const respuesta = await http.post<AreaCurricular>('/area-curricular', dto);
  return respuesta.data;
}

/**
 * Actualiza los datos de un área curricular existente (nombre, descripción o vigencia).
 */
async function actualizar(
  id: string,
  dto: UpdateAreaCurricularDto,
): Promise<AreaCurricular> {
  const respuesta = await http.patch<AreaCurricular>(`/area-curricular/${id}`, dto);
  return respuesta.data;
}

/**
 * Realiza el borrado lógico de un área curricular actualizando su vigencia a falso mediante PATCH.
 */
async function eliminar(id: string): Promise<AreaCurricular> {
  const respuesta = await http.patch<AreaCurricular>(`/area-curricular/${id}`, {
    vigencia: false,
  });
  return respuesta.data;
}

export const areaCurricularService = {
  listar,
  obtenerPorId,
  crear,
  actualizar,
  eliminar,
};
