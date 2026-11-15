import { defineStore } from 'pinia';
import { ref } from 'vue';

import { obtenerMiHorario } from '@/modules/horarios/services/miHorarioService';
import type { VistaMiHorario } from '@/modules/horarios/types/MiHorario';
import { interpretarErrorApi } from '@/shared/api/errores';

/**
 * Estado de «Mi horario» del docente: la semana que se muestra, si está cargando y el mensaje del
 * último error de carga.
 */
export const useMiHorarioStore = defineStore('miHorario', () => {
  const vista = ref<VistaMiHorario | null>(null);
  const cargando = ref(false);
  const error = ref<string | null>(null);

  /** Carga la semana del año indicado, o la del año que elija el servidor si no se indica. */
  async function cargar(anioEscolarId?: string): Promise<void> {
    cargando.value = true;
    error.value = null;
    try {
      vista.value = await obtenerMiHorario(anioEscolarId);
    } catch (causa) {
      error.value = interpretarErrorApi(causa).mensaje;
    } finally {
      cargando.value = false;
    }
  }

  async function cambiarAnio(anioEscolarId: string): Promise<void> {
    await cargar(anioEscolarId);
  }

  return { vista, cargando, error, cargar, cambiarAnio };
});
