import { http } from '@/shared/api/http';

import type {
  ActualizarAnioEscolarPayload,
  AnioEscolarDetallado,
  AnioEscolarFinanciero,
  CambiarEstadoAnioPayload,
  ConfiguracionFinanciera,
  CrearAnioEscolarPayload,
  GuardarConfiguracionFinanciera,
} from '../types/ConfiguracionFinanciera';

/**
 * Obtiene la lista completa de años escolares con su configuración financiera
 * y cronograma, ordenados por año descendente.
 * GET /anios-escolares
 */
async function listarAniosEscolaresCompletos(): Promise<AnioEscolarDetallado[]> {
  const respuesta = await http.get<AnioEscolarDetallado[]>('/anios-escolares');
  return respuesta.data;
}

/**
 * Registra un nuevo año escolar en estado POR_ABRIR junto a su configuración financiera.
 * POST /anios-escolares
 */
async function crearAnioEscolar(
  datos: CrearAnioEscolarPayload,
): Promise<AnioEscolarDetallado> {
  const respuesta = await http.post<AnioEscolarDetallado>('/anios-escolares', datos);
  return respuesta.data;
}

/**
 * Actualiza los datos de un año escolar y su configuración financiera.
 * PATCH /anios-escolares/:id
 */
async function actualizarAnioEscolar(
  id: string,
  datos: ActualizarAnioEscolarPayload,
): Promise<AnioEscolarDetallado> {
  const respuesta = await http.patch<AnioEscolarDetallado>(`/anios-escolares/${id}`, datos);
  return respuesta.data;
}

/**
 * Cambia el estado de un año escolar (ACTIVO o CERRADO).
 * PATCH /anios-escolares/:id/estado
 */
async function cambiarEstadoAnioEscolar(
  id: string,
  datos: CambiarEstadoAnioPayload,
): Promise<void> {
  await http.patch(`/anios-escolares/${id}/estado`, datos);
}

/**
 * Obtiene todos los años escolares registrados (compatibilidad).
 */
async function listarAniosEscolares(): Promise<AnioEscolarFinanciero[]> {
  const respuesta = await http.get<AnioEscolarFinanciero[]>('/anio-escolar');

  return respuesta.data;
}

/**
 * Obtiene la configuración financiera de un año escolar (compatibilidad).
 */
async function obtenerConfiguracionFinanciera(
  anioEscolarId: string,
): Promise<ConfiguracionFinanciera> {
  const respuesta = await http.get<ConfiguracionFinanciera>(
    `/configuracion-financiera/${anioEscolarId}`,
  );

  return respuesta.data;
}

/**
 * Registra o actualiza la configuración financiera (compatibilidad).
 */
async function guardarConfiguracionFinanciera(
  anioEscolarId: string,
  datos: GuardarConfiguracionFinanciera,
): Promise<ConfiguracionFinanciera> {
  const respuesta = await http.put<ConfiguracionFinanciera>(
    `/configuracion-financiera/${anioEscolarId}`,
    datos,
  );

  return respuesta.data;
}

export const configuracionFinancieraService = {
  listarAniosEscolaresCompletos,
  crearAnioEscolar,
  actualizarAnioEscolar,
  cambiarEstadoAnioEscolar,
  listarAniosEscolares,
  obtenerConfiguracionFinanciera,
  guardarConfiguracionFinanciera,
};
