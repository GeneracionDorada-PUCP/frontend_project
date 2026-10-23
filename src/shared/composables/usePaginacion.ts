import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue';

/** Filas por página cuando la pantalla no indica otra cantidad. */
export const TAMANO_PAGINA_POR_DEFECTO = 10;

/**
 * Pagina en el cliente una lista que ya llegó completa. Devuelve los elementos de la página
 * actual y los datos que necesita `BasePaginacion`. Si la lista se achica (por ejemplo, al
 * actualizarse) y la página actual queda fuera de rango, pasa a la última disponible.
 *
 * Para listados que el servidor ya devuelve paginados no hace falta: basta con `BasePaginacion`.
 */
export function usePaginacion<T>(
  elementos: MaybeRefOrGetter<readonly T[]>,
  tamanoPagina = TAMANO_PAGINA_POR_DEFECTO,
) {
  const pagina = ref(1);
  const total = computed(() => toValue(elementos).length);
  const totalPaginas = computed(() => Math.max(Math.ceil(total.value / tamanoPagina), 1));

  watch(totalPaginas, (cantidad) => {
    if (pagina.value > cantidad) {
      pagina.value = cantidad;
    }
  });

  const elementosPagina = computed(() => {
    const inicio = (pagina.value - 1) * tamanoPagina;
    return toValue(elementos).slice(inicio, inicio + tamanoPagina);
  });

  /** Vuelve a la primera página; se usa tras una búsqueda nueva. */
  function reiniciar(): void {
    pagina.value = 1;
  }

  return { pagina, total, totalPaginas, elementosPagina, tamanoPagina, reiniciar };
}
