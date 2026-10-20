import { defineStore } from 'pinia';
import { ref } from 'vue';

import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import type {
  ConfiguracionHorario,
  GuardarConfiguracionHorario,
} from '@/modules/horarios/types/ConfiguracionHorario';

export const useConfiguracionHorarioStore = defineStore('configuracionHorario', () => {
  const configuracion = ref<ConfiguracionHorario | null>(null);
  const cargando = ref(false);
  const guardando = ref(false);

  async function consultar(anioEscolarId: string): Promise<void> {
    cargando.value = true;
    try {
      configuracion.value = await configuracionHorarioService.consultar(anioEscolarId);
    } finally {
      cargando.value = false;
    }
  }

  async function guardar(anioEscolarId: string, datos: GuardarConfiguracionHorario): Promise<void> {
    guardando.value = true;
    try {
      configuracion.value = await configuracionHorarioService.guardar(anioEscolarId, datos);
    } finally {
      guardando.value = false;
    }
  }

  return { configuracion, cargando, guardando, consultar, guardar };
});
