import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { MAXIMO_VISIBLES, useNotificacionesStore } from '../useNotificacionesStore';

describe('useNotificacionesStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('agrega avisos con un id propio cada uno', () => {
    const store = useNotificacionesStore();

    const primero = store.agregar('exito', 'Guardado');
    const segundo = store.agregar('info', 'Aviso');

    expect(primero).not.toBe(segundo);
    expect(store.cola.map((n) => n.mensaje)).toEqual(['Guardado', 'Aviso']);
  });

  it.each([
    ['exito', 4000],
    ['info', 4000],
    ['advertencia', 6000],
    ['error', 6000],
  ] as const)('el aviso de tipo %s dura %i ms', (tipo, duracion) => {
    const store = useNotificacionesStore();

    store.agregar(tipo, 'Mensaje');

    expect(store.cola[0]?.duracion).toBe(duracion);
  });

  it(`muestra como máximo ${MAXIMO_VISIBLES} avisos y el resto espera`, () => {
    const store = useNotificacionesStore();
    for (let i = 1; i <= 5; i++) {
      store.agregar('info', `Aviso ${i}`);
    }

    expect(store.visibles).toHaveLength(MAXIMO_VISIBLES);
    expect(store.visibles[0]?.mensaje).toBe('Aviso 1');
  });

  it('al quitar un aviso entra el siguiente de la cola', () => {
    const store = useNotificacionesStore();
    const ids = [1, 2, 3, 4].map((i) => store.agregar('info', `Aviso ${i}`));

    store.quitar(ids[0]!);

    expect(store.visibles.map((n) => n.mensaje)).toEqual(['Aviso 2', 'Aviso 3', 'Aviso 4']);
  });

  it('limpia toda la cola', () => {
    const store = useNotificacionesStore();
    store.agregar('error', 'Falló');

    store.limpiar();

    expect(store.cola).toHaveLength(0);
  });
});
