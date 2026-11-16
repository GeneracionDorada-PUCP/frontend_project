import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';

import HomeView from '../HomeView.vue';

const NOMBRE_INSTITUCION = 'Colegio de Prueba';

const Vacio = defineComponent({ render: () => h('div') });

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: HomeView },
      { path: '/login', name: 'login', component: Vacio },
    ],
  });
}

async function montar() {
  const router = crearRouter();
  await router.push('/');
  await router.isReady();
  const pinia = createPinia();
  setActivePinia(pinia);
  useInstitucionStore().nombre = NOMBRE_INSTITUCION;
  const vista = mount(HomeView, { global: { plugins: [router, pinia] } });
  return { vista, router };
}

describe('HomeView', () => {
  it('muestra el nombre de la institución como título', async () => {
    const { vista } = await montar();

    expect(vista.find('h1').text()).toBe(NOMBRE_INSTITUCION);
  });

  it('muestra el mensaje de bienvenida', async () => {
    const { vista } = await montar();

    expect(vista.find('h2').text()).toBe('Bienvenido a la plataforma oficial');
    expect(vista.text()).toContain('ingrese con su cuenta institucional asignada');
  });

  it('muestra un aviso informativo sobre el acceso', async () => {
    const { vista } = await montar();
    const aviso = vista.find('.base-alerta');

    expect(aviso.classes()).toContain('base-alerta--info');
    expect(aviso.text()).toContain('Acceso reservado a usuarios autorizados');
  });

  it('lleva al inicio de sesión al pulsar el botón', async () => {
    const { vista, router } = await montar();

    await vista.find('button').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.path).toBe('/login');
  });

  it('ya no ofrece el enlace para recuperar la contraseña: está en el login', async () => {
    const { vista } = await montar();

    expect(vista.text()).not.toContain('¿Olvidó su contraseña?');
    expect(vista.find('a[href="/recuperar-contrasena"]').exists()).toBe(false);
  });

  it('la marca de la cabecera y el pie llevan el nombre de la institución', async () => {
    const { vista } = await montar();

    expect(vista.find('.home__marca-nombre').text()).toBe(NOMBRE_INSTITUCION);
    expect(vista.find('footer').text()).toContain(NOMBRE_INSTITUCION);
  });

  it('muestra el año actual en el pie de página', async () => {
    const { vista } = await montar();

    expect(vista.find('footer').text()).toContain(String(new Date().getFullYear()));
  });
});
