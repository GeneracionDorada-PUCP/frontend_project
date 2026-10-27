import axios from 'axios';
import { computed, ref, type ComputedRef, type Ref } from 'vue';

import { interpretarErrorApi, type CategoriaError } from '@/shared/api/errores';

export interface UsoErrorApi {
  categoria: Ref<CategoriaError | null>;
  mensaje: Ref<string>;
  detalles: Ref<string[]>;
  /** Tipo de `BaseAlerta` que corresponde a la categoría: advertencia para reglas de negocio, error para el resto. */
  tipoAlerta: ComputedRef<'advertencia' | 'error'>;
  /** Interpreta el error recibido y deja su mensaje listo para mostrarse. */
  manejarError: (error: unknown) => void;
  /** Borra el error mostrado, por ejemplo al reenviar el formulario. */
  limpiarError: () => void;
}

/**
 * Guarda el último error de la API ya traducido a un mensaje para el usuario, de modo que una
 * pantalla lo muestre con `BaseAlerta` sin interpretar códigos de estado.
 */
export function useErrorApi(): UsoErrorApi {
  const categoria = ref<CategoriaError | null>(null);
  const mensaje = ref('');
  const detalles = ref<string[]>([]);

  const tipoAlerta = computed(() => (categoria.value === 'reglaNegocio' ? 'advertencia' : 'error'));

  function manejarError(error: unknown): void {
    if (error instanceof Error && !axios.isAxiosError(error) && error.message) {
      categoria.value = 'validacion';
      mensaje.value = error.message;
      detalles.value = [];
      return;
    }
    const interpretado = interpretarErrorApi(error);
    categoria.value = interpretado.categoria;
    mensaje.value = interpretado.mensaje;
    detalles.value = interpretado.detalles;
  }

  function limpiarError(): void {
    categoria.value = null;
    mensaje.value = '';
    detalles.value = [];
  }

  return { categoria, mensaje, detalles, tipoAlerta, manejarError, limpiarError };
}
