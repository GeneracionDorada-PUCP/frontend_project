import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import PrimerAccesoView from '../PrimerAccesoView.vue';

vi.mock('@/modules/auth/utils/recargarEnLogin', () => ({
  recargarEnLogin: vi.fn<() => void>(),
}));

const Vacio = defineComponent({ render: () => h('div') });

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/primer-acceso', name: 'primer-acceso', component: PrimerAccesoView },
      { path: '/login', name: 'login', component: Vacio },
      { path: '/inicio', name: 'inicio', component: Vacio },
    ],
  });
}

async function montar() {
  const router = crearRouter();
  await router.push('/primer-acceso');
  await router.isReady();

  const vista = mount(PrimerAccesoView, {
    global: {
      plugins: [router],
    },
  });

  return { vista, router };
}

describe('PrimerAccesoView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    const authStore = useAuthStore();
    authStore.usuario = {
      id: 'usr-1',
      nombres: 'Claudia',
      apellidoPaterno: 'Chauca',
      apellidoMaterno: 'Polanco',
      correo: 'claudia@colegio.edu.pe',
      roles: ['Docente'],
      debeCambiarPassword: true,
    };
    authStore.token = 'mock-token';
  });

  it('muestra el encabezado de configuración de contraseña y saludo personalizado', async () => {
    const { vista } = await montar();

    expect(vista.find('h1').text()).toBe('Configuración de Contraseña');
    expect(vista.text()).toContain('Claudia Chauca Polanco');
    expect(vista.text()).toContain('Requisitos de seguridad:');
  });

  it('mantiene el botón de activación deshabilitado si las contraseñas no cumplen requisitos', async () => {
    const { vista } = await montar();
    const btnSubmit = vista.find('button[type="submit"]');

    expect(btnSubmit.attributes('disabled')).toBeDefined();
  });

  it('habilita el botón de activación cuando se ingresa una contraseña válida y coincidente', async () => {
    const { vista } = await montar();

    const inputs = vista.findAll('input[type="password"]');
    await inputs[0]!.setValue('ClaveSegura2026!');
    await inputs[1]!.setValue('ClaveSegura2026!');

    const btnSubmit = vista.find('button[type="submit"]');
    expect(btnSubmit.attributes('disabled')).toBeUndefined();
  });

  it('ejecuta cambiarPasswordInicial al enviar el formulario válido', async () => {
    const authStore = useAuthStore();
    vi.spyOn(authStore, 'cambiarPasswordInicial').mockResolvedValue('Contraseña configurada');

    const { vista } = await montar();

    const inputs = vista.findAll('input[type="password"]');
    await inputs[0]!.setValue('ClaveSegura2026!');
    await inputs[1]!.setValue('ClaveSegura2026!');

    await vista.find('form').trigger('submit.prevent');
    await flushPromises();

    expect(authStore.cambiarPasswordInicial).toHaveBeenCalledWith('ClaveSegura2026!');
  });

  it('permite cerrar sesión y recarga la aplicación en el login', async () => {
    const authStore = useAuthStore();
    vi.spyOn(authStore, 'logout').mockResolvedValue();

    const { vista, router } = await montar();
    const btnCerrar = vista.find('.primer-acceso__btn-cancelar');

    await btnCerrar.trigger('click');
    await flushPromises();

    expect(authStore.logout).toHaveBeenCalled();
    expect(recargarEnLogin).toHaveBeenCalledWith(router);
  });
});
