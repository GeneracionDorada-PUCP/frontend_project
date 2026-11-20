import { defineStore } from 'pinia';
import { ref } from 'vue';

import { interpretarErrorApi } from '@/shared/api/errores';

import { usuariosService } from '../services/usuariosService';
import type { VistaBloqueo } from '../types/usuarios';

/**
 * Estado del bloqueo de cuentas: qué puede hacerse con la cuenta de la persona abierta (menú o ficha),
 * si carga o procesa y el último error del servidor.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useBloqueoStore = defineStore('bloqueo', () => {
  const vista = ref<VistaBloqueo | null>(null);
  const cargando = ref(false);
  const procesando = ref(false);
  const error = ref<string | null>(null);

  async function cargar(personaId: string): Promise<void> {
    cargando.value = true;
    error.value = null;
    vista.value = null;
    try {
      vista.value = await usuariosService.obtenerBloqueo(personaId);
    } catch (causa) {
      error.value = interpretarErrorApi(causa).mensaje;
    } finally {
      cargando.value = false;
    }
  }

  /** Ejecuta la acción y devuelve `true` si quedó hecha; si falla deja el motivo en `error`. */
  async function ejecutar(accion: () => Promise<unknown>): Promise<boolean> {
    procesando.value = true;
    error.value = null;
    try {
      await accion();
      return true;
    } catch (causa) {
      error.value = interpretarErrorApi(causa).mensaje;
      return false;
    } finally {
      procesando.value = false;
    }
  }

  function bloquear(personaId: string): Promise<boolean> {
    return ejecutar(() => usuariosService.bloquearUsuario(personaId));
  }

  function desbloquear(personaId: string): Promise<boolean> {
    return ejecutar(() => usuariosService.desbloquearUsuario(personaId));
  }

  function limpiar(): void {
    vista.value = null;
    error.value = null;
  }

  return { vista, cargando, procesando, error, cargar, bloquear, desbloquear, limpiar };
});
