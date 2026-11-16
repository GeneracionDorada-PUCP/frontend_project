import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authService } from '@/modules/auth/services/authService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import RestablecerContrasenaView from '../RestablecerContrasenaView.vue';

vi.mock('@/modules/auth/services/authService', () => ({
  authService: {
    validarEnlaceRestablecimiento: vi.fn<() => Promise<unknown>>(),
    restablecerContrasena: vi.fn<() => Promise<unknown>>(),
  },
}));

const Vacio = defineComponent({ render: () => h('div') });
const configuracion = { headers: {} } as InternalAxiosRequestConfig;
const CLAVE = 'Clave2026!';

function error400(mensaje: string): AxiosError {
  return new AxiosError('Bad Request', 'ERR_BAD_REQUEST', configuracion, null, {
    status: 400,
    statusText: '',
    headers: {},
    config: configuracion,
    data: { message: mensaje },
  });
}

async function montar(consulta = '?token=token-abc') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/restablecer-contrasena', name: 'restablecer-contrasena', component: Vacio },
      { path: '/recuperar-contrasena', name: 'recuperar-contrasena', component: Vacio },
      { path: '/login', name: 'login', component: Vacio },
    ],
  });
  await router.push(`/restablecer-contrasena${consulta}`);
  await router.isReady();
  const vista = mount(RestablecerContrasenaView, { global: { plugins: [router] } });
  await flushPromises();
  return { vista, router };
}

type Vista = Awaited<ReturnType<typeof montar>>['vista'];

async function enviarFormulario(vista: Vista, contrasena = CLAVE) {
  const campos = vista.findAll('input[type="password"]');
  await campos[0]!.setValue(contrasena);
  await campos[1]!.setValue(contrasena);
  await vista.find('form').trigger('submit.prevent');
  await flushPromises();
}

describe('RestablecerContrasenaView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(authService.validarEnlaceRestablecimiento).mockResolvedValue({ valido: true });
  });

  it('quita el token de la barra de direcciones y lo valida con el servidor', async () => {
    const { router } = await montar();

    expect(authService.validarEnlaceRestablecimiento).toHaveBeenCalledWith('token-abc');
    expect(router.currentRoute.value.query.token).toBeUndefined();
    expect(router.currentRoute.value.fullPath).not.toContain('token');
  });

  it('con un enlace vigente muestra «Crear nueva contraseña» con el formulario y su botón', async () => {
    const { vista } = await montar();

    expect(vista.find('h1').text()).toBe('Crear nueva contraseña');
    expect(vista.findAll('input[type="password"]')).toHaveLength(2);
    expect(vista.find('button[type="submit"]').text()).toBe('Cambiar contraseña');
  });

  it('mientras valida el enlace no muestra el formulario ni el aviso de enlace no válido', async () => {
    vi.mocked(authService.validarEnlaceRestablecimiento).mockReturnValue(new Promise(() => {}));
    const { vista } = await montar();

    expect(vista.find('h1').text()).toBe('Crear nueva contraseña');
    expect(vista.find('form').exists()).toBe(false);
    expect(vista.text()).not.toContain('Solicitar un nuevo enlace');
    expect(vista.get('.base-loader--grande').text()).toBe('Validando el enlace…');
  });

  it('sin token muestra el enlace no válido sin consultar al servidor', async () => {
    const { vista } = await montar('');

    expect(authService.validarEnlaceRestablecimiento).not.toHaveBeenCalled();
    expect(vista.find('h1').text()).toBe('Crear nueva contraseña');
    expect(vista.text()).toContain('El enlace no es válido');
    expect(vista.text()).toContain('El enlace venció o ya fue utilizado');
  });

  it('con un enlace que el servidor da por no válido muestra el enlace no válido', async () => {
    vi.mocked(authService.validarEnlaceRestablecimiento).mockResolvedValue({ valido: false });
    const { vista } = await montar();

    expect(vista.text()).toContain('El enlace no es válido');
    expect(vista.text()).toContain('El enlace venció o ya fue utilizado');
    expect(vista.find('form').exists()).toBe(false);
  });

  it('en el enlace no válido ofrece «Solicitar un nuevo enlace», que lleva a pedirlo, y «Volver a iniciar sesión»', async () => {
    vi.mocked(authService.validarEnlaceRestablecimiento).mockResolvedValue({ valido: false });
    const { vista, router } = await montar();

    expect(vista.find('a[href="/login"]').text()).toBe('Volver a iniciar sesión');
    const nuevo = vista.findAll('button').find((b) => b.text() === 'Solicitar un nuevo enlace');
    await nuevo!.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('recuperar-contrasena');
  });

  it('si la validación falla por conexión muestra ese error junto al enlace no válido', async () => {
    vi.mocked(authService.validarEnlaceRestablecimiento).mockRejectedValue(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    );
    const { vista } = await montar();

    expect(vista.text()).toContain('No se pudo conectar con el servidor');
    expect(vista.find('form').exists()).toBe(false);
  });

  it('al cambiar la contraseña envía el token y la contraseña, y muestra «Contraseña cambiada»', async () => {
    vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'ok' });
    const { vista } = await montar();

    await enviarFormulario(vista);

    expect(authService.restablecerContrasena).toHaveBeenCalledWith('token-abc', CLAVE);
    expect(vista.text()).toContain('Contraseña cambiada');
    expect(vista.find('form').exists()).toBe(false);
  });

  it('en el éxito no repite el título «Crear nueva contraseña»: «Contraseña cambiada» es el único h1', async () => {
    vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'ok' });
    const { vista } = await montar();

    await enviarFormulario(vista);

    expect(vista.text()).not.toContain('Crear nueva contraseña');
    expect(vista.findAll('h1')).toHaveLength(1);
    expect(vista.find('h1').text()).toBe('Contraseña cambiada');
  });

  it('«Ir a iniciar sesión» lleva al login', async () => {
    vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'ok' });
    const { vista, router } = await montar();
    await enviarFormulario(vista);

    const ir = vista.findAll('button').find((boton) => boton.text() === 'Ir a iniciar sesión');
    await ir!.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('login');
  });

  it('al cambiar la contraseña descarta la sesión que hubiera abierta en el navegador', async () => {
    vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'ok' });
    const { vista } = await montar();
    const store = useAuthStore();
    store.token = 'token-sesion';

    await enviarFormulario(vista);

    expect(store.token).toBeNull();
  });

  it('un error que no es del enlace se muestra en el formulario sin perder lo escrito', async () => {
    vi.mocked(authService.restablecerContrasena).mockRejectedValueOnce(
      error400('La contraseña no cumple la política'),
    );
    const { vista } = await montar();

    await enviarFormulario(vista);

    expect(vista.text()).toContain('La contraseña no cumple la política');
    expect(vista.find('form').exists()).toBe(true);
    const primerCampo = vista.find('input[type="password"]').element as HTMLInputElement;
    expect(primerCampo.value).toBe(CLAVE);
  });

  it('si el servidor rechaza el cambio porque el enlace ya no sirve, muestra el enlace no válido', async () => {
    vi.mocked(authService.restablecerContrasena).mockRejectedValueOnce(
      error400('El enlace no es válido o ya venció'),
    );
    vi.mocked(authService.validarEnlaceRestablecimiento)
      .mockResolvedValueOnce({ valido: true })
      .mockResolvedValueOnce({ valido: false });
    const { vista } = await montar();

    await enviarFormulario(vista);

    expect(vista.find('form').exists()).toBe(false);
    expect(vista.text()).toContain('El enlace no es válido');
  });

  it('en el formulario pide definir una nueva contraseña', async () => {
    const { vista } = await montar();

    expect(vista.text()).toContain('Defina una nueva contraseña para su cuenta.');
  });

  it('el éxito resume lo que quedó hecho: contraseña actualizada, demás sesiones cerradas y enlace inutilizado', async () => {
    vi.mocked(authService.restablecerContrasena).mockResolvedValueOnce({ mensaje: 'ok' });
    const { vista } = await montar();

    await enviarFormulario(vista);

    const resumen = vista.findAll('.restablecer__resumen li').map((punto) => punto.text());
    expect(resumen).toEqual([
      'Contraseña actualizada',
      'Demás sesiones cerradas',
      'El enlace ya no se puede reutilizar',
    ]);
    expect(vista.text()).toContain('Contraseña cambiada');
  });
});
