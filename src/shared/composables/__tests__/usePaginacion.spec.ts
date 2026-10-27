import { nextTick, ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { TAMANO_PAGINA_POR_DEFECTO, usePaginacion } from '../usePaginacion';

const numeros = (cantidad: number) => Array.from({ length: cantidad }, (_, i) => i + 1);

describe('usePaginacion', () => {
  it('empieza en la primera página con el tamaño por defecto', () => {
    const { pagina, elementosPagina, tamanoPagina } = usePaginacion(numeros(25));

    expect(pagina.value).toBe(1);
    expect(tamanoPagina).toBe(TAMANO_PAGINA_POR_DEFECTO);
    expect(elementosPagina.value).toEqual(numeros(10));
  });

  it('devuelve los elementos de la página elegida y la última incompleta', () => {
    const { pagina, elementosPagina, total, totalPaginas } = usePaginacion(numeros(25), 10);

    pagina.value = 3;

    expect(total.value).toBe(25);
    expect(totalPaginas.value).toBe(3);
    expect(elementosPagina.value).toEqual([21, 22, 23, 24, 25]);
  });

  it('con una lista vacía hay una sola página y ningún elemento', () => {
    const { totalPaginas, elementosPagina } = usePaginacion<number>([]);

    expect(totalPaginas.value).toBe(1);
    expect(elementosPagina.value).toEqual([]);
  });

  it('sigue los cambios de la lista', () => {
    const lista = ref(numeros(5));
    const { elementosPagina, totalPaginas } = usePaginacion(lista, 2);

    lista.value = numeros(7);

    expect(totalPaginas.value).toBe(4);
    expect(elementosPagina.value).toEqual([1, 2]);
  });

  it('si la lista se achica, pasa a la última página disponible', async () => {
    const lista = ref(numeros(30));
    const { pagina, elementosPagina } = usePaginacion(lista, 10);
    pagina.value = 3;

    lista.value = numeros(12);
    await nextTick();

    expect(pagina.value).toBe(2);
    expect(elementosPagina.value).toEqual([11, 12]);
  });

  it('reiniciar vuelve a la primera página', () => {
    const { pagina, reiniciar } = usePaginacion(numeros(30));
    pagina.value = 3;

    reiniciar();

    expect(pagina.value).toBe(1);
  });
});
