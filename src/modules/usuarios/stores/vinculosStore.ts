import { defineStore } from 'pinia';
import { ref } from 'vue';

import { useErrorApi } from '@/shared/composables/useErrorApi';

import { usuariosService } from '../services/usuariosService';
import type {
  ApoderadoEncontrado,
  EstudianteEncontrado,
  EstudianteRegistrado,
  PayloadRegistrarEstudiante,
} from '../types/usuarios';

/** Largo mínimo del criterio para buscar; el servidor responde vacío con menos. */
const LARGO_MINIMO_BUSQUEDA = 2;

/**
 * @description Estado de los vínculos que se crean desde «Registrar persona»: búsqueda de apoderados y
 * estudiantes existentes y alta de un estudiante con sus apoderados.
 */
// oxlint-disable-next-line max-lines-per-function -- el setup de Pinia reúne el estado y las acciones del módulo; cada acción interna sí cumple el límite.
export const useVinculosStore = defineStore('vinculos', () => {
  const guardando = ref(false);
  const buscando = ref(false);
  const { mensaje, manejarError, limpiarError } = useErrorApi();
  const {
    mensaje: mensajeBusqueda,
    manejarError: errorDeBusqueda,
    limpiarError: limpiarBusqueda,
  } = useErrorApi();

  /** Busca sin lanzar: ante un fallo devuelve vacío y deja el motivo en `mensajeBusqueda`. */
  async function buscar<T>(criterio: string, consulta: (q: string) => Promise<T[]>): Promise<T[]> {
    const limpio = criterio.trim();
    if (limpio.length < LARGO_MINIMO_BUSQUEDA) {
      return [];
    }
    buscando.value = true;
    limpiarBusqueda();
    try {
      return await consulta(limpio);
    } catch (causa) {
      errorDeBusqueda(causa);
      return [];
    } finally {
      buscando.value = false;
    }
  }

  function buscarApoderados(criterio: string): Promise<ApoderadoEncontrado[]> {
    return buscar(criterio, (q) => usuariosService.buscarApoderados(q));
  }

  function buscarEstudiantes(criterio: string): Promise<EstudianteEncontrado[]> {
    return buscar(criterio, (q) => usuariosService.buscarEstudiantes(q));
  }

  /** @returns Lo creado, o `null` si falló (el motivo queda en `mensaje`). */
  async function registrarEstudiante(
    payload: PayloadRegistrarEstudiante,
  ): Promise<EstudianteRegistrado | null> {
    guardando.value = true;
    limpiarError();
    try {
      return await usuariosService.registrarEstudiante(payload);
    } catch (causa) {
      manejarError(causa);
      return null;
    } finally {
      guardando.value = false;
    }
  }

  return {
    guardando,
    buscando,
    mensaje,
    mensajeBusqueda,
    limpiarError,
    buscarApoderados,
    buscarEstudiantes,
    registrarEstudiante,
  };
});
