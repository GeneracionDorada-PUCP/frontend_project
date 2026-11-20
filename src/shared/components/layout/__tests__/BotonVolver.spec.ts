import { flushPromises, mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import BotonVolver from '@/shared/components/layout/BotonVolver.vue';

async function montar(props: Record<string, unknown> = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'origen', component: { template: '<div />' } },
      { path: '/config', name: 'configuracion', component: { template: '<div />' } },
    ],
  });
  await router.push({ name: 'origen' });
  const wrapper = mount(BotonVolver, {
    props: { destino: { name: 'configuracion' }, texto: 'Volver a Configuración', ...props },
    global: { plugins: [router] },
  });
  return { wrapper, router };
}

describe('BotonVolver', () => {
  it('muestra el texto con una flecha hacia atrás', async () => {
    const { wrapper } = await montar();

    expect(wrapper.text()).toBe('Volver a Configuración');
    expect(wrapper.find('svg').exists()).toBe(true);
  });

  it('al pulsarlo lleva al destino', async () => {
    const { wrapper, router } = await montar();

    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('configuracion');
  });

  it('deshabilitado no navega', async () => {
    const { wrapper, router } = await montar({ deshabilitado: true });

    await wrapper.get('button').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('origen');
    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
  });
});
