import { http } from '@/shared/api/http';
import type {
  ConfiguracionEvaluacion,
  GuardarConfiguracionEvaluacionDto,
  NivelLogro,
} from '@/modules/academico/types/ConfiguracionEvaluacion';

/** Lista el catálogo oficial de niveles de logro (AD, A, B, C). */
async function listarNivelesLogro(): Promise<NivelLogro[]> {
  const respuesta = await http.get<NivelLogro[]>('/nivel-logro');
  return respuesta.data;
}

/** Obtiene el régimen de calificación de un año escolar (vacío si aún no se configuró). */
async function obtener(anioEscolarId: string): Promise<ConfiguracionEvaluacion> {
  const respuesta = await http.get<ConfiguracionEvaluacion>(
    `/configuracion-evaluacion/anio-escolar/${anioEscolarId}`,
  );
  return respuesta.data;
}

/** Guarda el régimen de calificación y, si es cuantitativo, su tabla de equivalencias. */
async function guardar(
  anioEscolarId: string,
  dto: GuardarConfiguracionEvaluacionDto,
): Promise<ConfiguracionEvaluacion> {
  const respuesta = await http.put<ConfiguracionEvaluacion>(
    `/configuracion-evaluacion/anio-escolar/${anioEscolarId}`,
    dto,
  );
  return respuesta.data;
}

/** Servicio HTTP del régimen de calificación (AC-H23). */
export const configuracionEvaluacionService = { listarNivelesLogro, obtener, guardar };
