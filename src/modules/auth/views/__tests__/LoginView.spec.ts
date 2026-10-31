import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it } from 'vitest';

import LoginView from '../LoginView.vue';

const Vacio = defineComponent({ render: () => h('div') });

async function montar(consulta: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: LoginView },
      { path: '/inicio', name: 'inicio', component: Vacio },
      { path: '/primer-acceso', name: 'primer-acceso', component: Vacio },
    ],
  });
  await router.push(`/login${consulta}`);
  await router.isReady();
  const vista = mount(LoginView, { global: { plugins: [router] } });
  await flushPromises();
  return vista;
}

describe('LoginView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('avisa que la sesión expiró cuando se llega con ese motivo', async () => {
    const vista = await montar('?motivo=sesion-expirada&redirigir=%2Ftutor%2Fasistencia');

    expect(vista.find('[role="alert"], .base-alerta').text()).toContain(
      'Su sesión expiró. Inicie sesión de nuevo.',
    );
  });

  it('avisa que la sesión se cerró cuando se llega con ese motivo', async () => {
    const vista = await montar('?motivo=sesion-cerrada');

    expect(vista.find('[role="alert"], .base-alerta').text()).toContain(
      'Su sesión se cerró. Inicie sesión de nuevo.',
    );
  });

  it('no muestra ningún aviso al entrar normalmente', async () => {
    const vista = await montar('');

    expect(vista.text()).not.toContain('Su sesión expiró');
  });
});
