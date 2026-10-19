import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { useNotificacionesStore } from '../../../stores/useNotificacionesStore';
import ContenedorToasts from '../ContenedorToasts.vue';

const montados: ReturnType<typeof mount>[] = [];

// El contenedor dibuja en el body (Teleport), por eso se consulta `document.body`.
function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(ContenedorToasts, { global: { plugins: [pinia] } });
  montados.push(wrapper);
  return useNotificacionesStore();
}

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
});

describe('ContenedorToasts', () => {
  it('muestra los avisos de la cola', async () => {
    const store = montar();

    store.agregar('exito', 'Guardado');
    await nextTick();

    expect(document.body.textContent).toContain('Guardado');
  });

  it('limita a tres los avisos visibles', async () => {
    const store = montar();

    for (let i = 1; i <= 5; i++) {
      store.agregar('info', `Aviso ${i}`);
    }
    await nextTick();

    expect(document.body.querySelectorAll('.base-toast')).toHaveLength(3);
  });

  it('retira el aviso de la cola cuando se cierra', async () => {
    const store = montar();
    store.agregar('error', 'Falló');
    await nextTick();

    document.body.querySelector<HTMLButtonElement>('.base-toast__cerrar')?.click();
    await nextTick();

    expect(store.cola).toHaveLength(0);
  });
});
