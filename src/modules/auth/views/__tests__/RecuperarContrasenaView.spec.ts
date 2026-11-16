import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authService } from '@/modules/auth/services/authService';
import RecuperarContrasenaView from '../RecuperarContrasenaView.vue';

vi.mock('@/modules/auth/services/authService', () => ({
  authService: { solicitarRecuperacion: vi.fn<() => Promise<unknown>>() },
}));

const Vacio = defineComponent({ render: () => h('div') });
const configuracion = { headers: {} } as InternalAxiosRequestConfig;

function error429(): AxiosError {
  return new AxiosError('Too Many Requests', 'ERR_BAD_REQUEST', configuracion, null, {
    status: 429,
    statusText: '',
    headers: {},
    config: configuracion,
    data: {},
  });
}

async function montar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/recuperar-contrasena', name: 'recuperar-contrasena', component: Vacio },
      { path: '/login', name: 'login', component: Vacio },
    ],
  });
  await router.push('/recuperar-contrasena');
  await router.isReady();
  const vista = mount(RecuperarContrasenaView, { global: { plugins: [router] } });
  return Object.assign(vista, { router });
}

async function pedirEnlace(vista: Awaited<ReturnType<typeof montar>>, correo: string) {
  await vista.find('input[type="email"]').setValue(correo);
  await vista.find('form').trigger('submit.prevent');
  await flushPromises();
}

describe('RecuperarContrasenaView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('muestra el título, el campo de correo, el botón «Enviar enlace» y el regreso al login', async () => {
    const vista = await montar();

    expect(vista.find('h1').text()).toBe('¿Olvidó su contraseña?');
    expect(vista.find('input[type="email"]').exists()).toBe(true);
    expect(vista.find('button[type="submit"]').text()).toBe('Enviar enlace');
    expect(vista.find('a[href="/login"]').text()).toBe('Volver a iniciar sesión');
  });

  it('mantiene el botón desactivado mientras el correo esté vacío', async () => {
    const vista = await montar();
    const boton = vista.find('button[type="submit"]');

    expect(boton.attributes('disabled')).toBeDefined();
    await vista.find('input[type="email"]').setValue('   ');
    expect(boton.attributes('disabled')).toBeDefined();
    await vista.find('input[type="email"]').setValue('ana@colegio.edu.pe');
    expect(boton.attributes('disabled')).toBeUndefined();
  });

  it('envía el correo sin espacios sobrantes y muestra «Revise su correo»', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'ok' });
    const vista = await montar();

    await pedirEnlace(vista, '  ana@colegio.edu.pe ');

    expect(authService.solicitarRecuperacion).toHaveBeenCalledWith('ana@colegio.edu.pe');
    expect(vista.text()).toContain('Revise su correo');
    expect(vista.find('form').exists()).toBe(false);
  });

  it('tras enviar menciona el correo escrito, sin espacios sobrantes, y sigue diciendo «si está registrado»', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'ok' });
    const vista = await montar();

    await pedirEnlace(vista, '  ana@colegio.edu.pe ');

    expect(vista.text()).toContain('Si ana@colegio.edu.pe está registrado, le enviamos un enlace');
  });

  it('menciona el mismo texto para un correo que no existe: la pantalla no revela qué cuentas hay', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'ok' });
    const vista = await montar();

    await pedirEnlace(vista, 'no.existe@colegio.edu.pe');

    expect(vista.text()).toContain(
      'Si no.existe@colegio.edu.pe está registrado, le enviamos un enlace',
    );
  });

  it('tras enviar explica que el enlace tiene vigencia limitada y sirve una sola vez, y qué hacer si no llega', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'ok' });
    const vista = await montar();

    await pedirEnlace(vista, 'ana@colegio.edu.pe');

    expect(vista.text()).toContain(
      'El enlace tiene vigencia limitada y solo puede usarse una vez.',
    );
    expect(vista.text()).toContain('¿No le llegó? Revise la carpeta de correo no deseado');
  });

  it('tras enviar ofrece «Volver a iniciar sesión», que lleva al login, y «Solicitar otro enlace»', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'ok' });
    const vista = await montar();
    await pedirEnlace(vista, 'ana@colegio.edu.pe');

    expect(vista.text()).toContain('Solicitar otro enlace');
    const volver = vista.findAll('button').find((b) => b.text() === 'Volver a iniciar sesión');
    await volver!.trigger('click');
    await flushPromises();

    expect(vista.router.currentRoute.value.name).toBe('login');
  });

  it('«Solicitar otro enlace» vuelve al formulario conservando el correo escrito', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockResolvedValueOnce({ mensaje: 'ok' });
    const vista = await montar();
    await pedirEnlace(vista, 'ana@colegio.edu.pe');

    const otro = vista.findAll('button').find((boton) => boton.text() === 'Solicitar otro enlace');
    await otro!.trigger('click');

    expect(vista.find('form').exists()).toBe(true);
    expect((vista.find('input[type="email"]').element as HTMLInputElement).value).toBe(
      'ana@colegio.edu.pe',
    );
  });

  it('un 429 muestra el aviso de demasiadas solicitudes y no el de «Revise su correo»', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockRejectedValueOnce(error429());
    const vista = await montar();

    await pedirEnlace(vista, 'ana@colegio.edu.pe');

    expect(vista.text()).toContain('Demasiadas solicitudes. Intente nuevamente en unos minutos.');
    expect(vista.text()).not.toContain('Revise su correo');
    expect(vista.find('form').exists()).toBe(true);
  });

  it('un error de conexión se muestra y deja volver a intentar', async () => {
    vi.mocked(authService.solicitarRecuperacion).mockRejectedValueOnce(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    );
    const vista = await montar();

    await pedirEnlace(vista, 'ana@colegio.edu.pe');

    expect(vista.text()).toContain('No se pudo conectar con el servidor');
    expect(vista.text()).not.toContain('Revise su correo');
    expect(vista.find('button[type="submit"]').attributes('disabled')).toBeUndefined();
  });
});
