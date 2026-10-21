import { defineStore } from 'pinia';
import { ref } from 'vue';

import { entregablesService } from '../services/entregablesService';
import type { CrearEntregablePayload, Entregable } from '../types/Entregable';

export const useEntregablesStore = defineStore('entregables', () => {
  const entregables = ref<Entregable[]>([]);
  const cargando = ref(false);
  const mensajeError = ref<string | null>(null);

  async function cargar(asignacionCursoId: string, periodoAcademicoId: string): Promise<void> {
    cargando.value = true;
    mensajeError.value = null;

    try {
      entregables.value = await entregablesService.listar(asignacionCursoId, periodoAcademicoId);
    } catch {
      mensajeError.value = 'No se pudieron cargar los entregables.';
    } finally {
      cargando.value = false;
    }
  }

  async function registrar(payload: CrearEntregablePayload): Promise<boolean> {
    cargando.value = true;
    mensajeError.value = null;

    try {
      const creado = await entregablesService.registrar(payload);
      entregables.value.push(creado);
      return true;
    } catch {
      mensajeError.value = 'No se pudo registrar el entregable.';
      return false;
    } finally {
      cargando.value = false;
    }
  }

  return {
    entregables,
    cargando,
    mensajeError,
    cargar,
    registrar,
  };
});
