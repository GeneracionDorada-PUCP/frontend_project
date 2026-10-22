import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { useConfirmacionStore } from '../useConfirmacionStore';

const opciones = { titulo: 'Eliminar', mensaje: '¿Seguro?' };

describe('useConfirmacionStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('no tiene ninguna solicitud al inicio', () => {
    expect(useConfirmacionStore().solicitud).toBeNull();
  });

  it('guarda la solicitud mientras espera respuesta', () => {
    const store = useConfirmacionStore();

    void store.pedir(opciones);

    expect(store.solicitud?.opciones).toEqual(opciones);
  });

  it('resuelve true al confirmar y limpia la solicitud', async () => {
    const store = useConfirmacionStore();
    const respuesta = store.pedir(opciones);

    store.responder(true);

    await expect(respuesta).resolves.toBe(true);
    expect(store.solicitud).toBeNull();
  });

  it('resuelve false al cancelar', async () => {
    const store = useConfirmacionStore();
    const respuesta = store.pedir(opciones);

    store.responder(false);

    await expect(respuesta).resolves.toBe(false);
  });

  it('una solicitud nueva cancela la anterior que seguía pendiente', async () => {
    const store = useConfirmacionStore();
    const primera = store.pedir(opciones);
    const segunda = store.pedir({ titulo: 'Otra', mensaje: 'Otra' });

    await expect(primera).resolves.toBe(false);
    expect(store.solicitud?.opciones.titulo).toBe('Otra');

    store.responder(true);
    await expect(segunda).resolves.toBe(true);
  });

  it('responder sin solicitud pendiente no falla', () => {
    expect(() => useConfirmacionStore().responder(true)).not.toThrow();
  });
});
