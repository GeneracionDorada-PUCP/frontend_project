import { defineStore } from 'pinia';

import { configuracionFinancieraService } from '@/modules/financiero/services/configuracionFinancieraService';
import type {
  ActualizarAnioEscolarPayload,
  AnioEscolarDetallado,
} from '@/modules/financiero/types/ConfiguracionFinanciera';

/**
 * @author Equipo Administración
 * @date 2026-11-27
 * @description Acciones de la configuración de años escolares (Director). Las pantallas llaman a
 * la API solo a través de estas acciones.
 */
export const useConfiguracionFinancieraStore = defineStore('configuracionFinanciera', () => {
  /** Guarda cambios del año escolar: datos, configuración financiera o periodo de matrícula. */
  function actualizarAnioEscolar(
    anioEscolarId: string,
    payload: ActualizarAnioEscolarPayload,
  ): Promise<AnioEscolarDetallado> {
    return configuracionFinancieraService.actualizarAnioEscolar(anioEscolarId, payload);
  }

  return { actualizarAnioEscolar };
});
