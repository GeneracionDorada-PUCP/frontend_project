import { defineStore } from 'pinia';
import { ref } from 'vue';

import { interpretarErrorApi } from '@/shared/api/errores';

import { usuariosService } from '../services/usuariosService';

/** Estado de la acción de activar o inactivar a un docente: si está procesando y el último error del servidor. */
export const useActivoDocenteStore = defineStore('activoDocente', () => {
  const procesando = ref(false);
  const error = ref<string | null>(null);

  /** @returns `true` si el cambio quedó hecho; si falla deja el motivo en `error`. */
  async function cambiar(docenteId: string, activo: boolean): Promise<boolean> {
    procesando.value = true;
    error.value = null;
    try {
      await usuariosService.actualizarDocente(docenteId, { activo });
      return true;
    } catch (causa) {
      error.value = interpretarErrorApi(causa).mensaje;
      return false;
    } finally {
      procesando.value = false;
    }
  }

  return { procesando, error, cambiar };
});
