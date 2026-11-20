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
      { path: '/recuperar-contrasena', name: 'recuperar-contrasena', component: Vacio },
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

  it('CA-71: avisa que la cuenta está bloqueada cuando la sesión cayó por ese motivo', async () => {
    const vista = await montar('?motivo=cuenta-bloqueada');

    expect(vista.find('[role="alert"], .base-alerta').text()).toContain(
      'Su cuenta está bloqueada. Comuníquese con la administración.',
    );
  });

  it('ofrece «¿Olvidó su contraseña?» bajo el botón «Ingresar», hacia la recuperación', async () => {
    const vista = await montar('');
    const enlace = vista.find('a[href="/recuperar-contrasena"]');

    expect(enlace.text()).toBe('¿Olvidó su contraseña?');
    const html = vista.html();
    expect(html.indexOf('Ingresar')).toBeLessThan(html.indexOf('¿Olvidó su contraseña?'));
  });

  it('no muestra ningún aviso al entrar normalmente', async () => {
    const vista = await montar('');

    expect(vista.text()).not.toContain('Su sesión expiró');
  });
});
