import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authService } from '@/modules/auth/services/authService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';
import CambiarContrasenaView from '../CambiarContrasenaView.vue';

vi.mock('@/modules/auth/services/authService', () => ({
  authService: { cambiarContrasena: vi.fn<() => Promise<unknown>>() },
}));

const Vacio = defineComponent({ render: () => h('div') });
const configuracion = { headers: {} } as InternalAxiosRequestConfig;
const ACTUAL = 'ClaveActual2026!';
const NUEVA = 'ClaveNueva2026!';

function error400(mensaje: string): AxiosError {
  return new AxiosError('Bad Request', 'ERR_BAD_REQUEST', configuracion, null, {
    status: 400,
    statusText: '',
    headers: {},
    config: configuracion,
    data: { message: mensaje },
  });
}

async function montar() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mi-perfil', name: 'mi-perfil', component: Vacio },
      { path: '/inicio', name: 'inicio', component: Vacio },
      {
        path: '/mi-perfil/cambiar-contrasena',
        name: 'cambiar-contrasena',
        component: CambiarContrasenaView,
      },
    ],
  });
  await router.push('/mi-perfil/cambiar-contrasena');
  await router.isReady();
  // La vista se monta dentro de un RouterView, como en la aplicación: así funcionan sus guardas de salida.
  const vista = mount(defineComponent({ render: () => h(RouterView) }), {
    global: { plugins: [router] },
  });
  await flushPromises();
  return { vista, router };
}

type Vista = Awaited<ReturnType<typeof montar>>['vista'];

const campos = (vista: Vista) => vista.findAll('input[type="password"]');
const boton = (vista: Vista, texto: string) =>
  vista.findAll('button').find((b) => b.text() === texto)!;

async function escribir(vista: Vista, actual: string, nueva: string, confirmacion = nueva) {
  const [a, n, c] = campos(vista);
  await a!.setValue(actual);
  await n!.setValue(nueva);
  await c!.setValue(confirmacion);
}

async function enviar(vista: Vista) {
  await vista.find('form').trigger('submit.prevent');
  await flushPromises();
}

describe('CambiarContrasenaView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('muestra el título, el enlace de regreso, los tres campos, los requisitos y el aviso de los cinco intentos', async () => {
    const { vista } = await montar();

    expect(vista.find('h1').text()).toBe('Cambiar contraseña');
    expect(vista.find('a[href="/mi-perfil"]').text()).toBe('Volver a Mi Perfil');
    expect(campos(vista)).toHaveLength(3);
    expect(vista.text()).toContain('Contraseña actual');
    expect(vista.text()).toContain('Nueva contraseña');
    expect(vista.text()).toContain('Confirmar nueva contraseña');
    expect(vista.text()).toContain('Requisitos de seguridad:');
    expect(vista.text()).toContain('Cinco intentos fallidos bloquean su cuenta');
    expect(vista.text()).toContain(
      'Si se equivoca 5 veces con su contraseña actual, su cuenta se bloquea por 15 minutos.',
    );
  });

  it('le habla de usted: el subtítulo pide «su contraseña actual» y avisa de «sus demás sesiones»', async () => {
    const { vista } = await montar();

    expect(vista.text()).toContain(
      'Ingrese su contraseña actual y defina una nueva. Al cambiarla se cerrarán sus demás sesiones abiertas; esta sesión continúa.',
    );
  });

  it('mantiene «Cambiar contraseña» desactivado hasta tener la actual y una nueva válida, confirmada y distinta', async () => {
    const { vista } = await montar();
    const envio = vista.find('button[type="submit"]');

    expect(envio.attributes('disabled')).toBeDefined();
    await escribir(vista, '', NUEVA);
    expect(envio.attributes('disabled')).toBeDefined();
    await escribir(vista, ACTUAL, NUEVA, 'Otra2026!');
    expect(envio.attributes('disabled')).toBeDefined();
    await escribir(vista, ACTUAL, NUEVA);
    expect(envio.attributes('disabled')).toBeUndefined();
  });

  it('con la nueva igual a la actual el botón sigue desactivado y «Distinta de la contraseña actual» queda sin cumplir', async () => {
    const { vista } = await montar();

    await escribir(vista, NUEVA, NUEVA);

    expect(vista.find('button[type="submit"]').attributes('disabled')).toBeDefined();
    const linea = vista
      .findAll('li')
      .find((li) => li.text() === 'Distinta de la contraseña actual');
    expect(linea!.classes()).not.toContain('requisitos__item--cumplido');
  });

  it('al enviar llama al servicio con la contraseña actual y la nueva', async () => {
    vi.mocked(authService.cambiarContrasena).mockResolvedValueOnce({
      mensaje: 'ok',
      access_token: 'token-nuevo',
    });
    const { vista } = await montar();
    await escribir(vista, ACTUAL, NUEVA);

    await enviar(vista);

    expect(authService.cambiarContrasena).toHaveBeenCalledExactlyOnceWith(ACTUAL, NUEVA);
  });

  it('si sale bien, avisa que cambió la contraseña y cerró las demás sesiones, vuelve a Mi Perfil y guarda el token nuevo', async () => {
    vi.mocked(authService.cambiarContrasena).mockResolvedValueOnce({
      mensaje: 'ok',
      access_token: 'token-nuevo',
    });
    const { vista, router } = await montar();
    await escribir(vista, ACTUAL, NUEVA);

    await enviar(vista);

    const avisos = useNotificacionesStore().cola.map((n) => [n.tipo, n.mensaje]);
    expect(avisos).toContainEqual([
      'exito',
      'Contraseña cambiada correctamente. Se cerraron sus demás sesiones.',
    ]);
    expect(router.currentRoute.value.name).toBe('mi-perfil');
    expect(useAuthStore().token).toBe('token-nuevo');
  });

  it('con la actual incorrecta muestra el mensaje del servidor, conserva lo escrito y no sale de la página', async () => {
    vi.mocked(authService.cambiarContrasena).mockRejectedValueOnce(
      error400('La contraseña actual es incorrecta'),
    );
    const store = useAuthStore();
    store.token = 'token-viejo';
    const { vista, router } = await montar();
    await escribir(vista, 'Equivocada1!', NUEVA);

    await enviar(vista);

    expect(vista.text()).toContain('La contraseña actual es incorrecta');
    expect((campos(vista)[0]!.element as HTMLInputElement).value).toBe('Equivocada1!');
    expect((campos(vista)[1]!.element as HTMLInputElement).value).toBe(NUEVA);
    expect(router.currentRoute.value.name).toBe('cambiar-contrasena');
    expect(store.token).toBe('token-viejo');
    expect(useNotificacionesStore().cola).toHaveLength(0);
  });

  it('mientras se envía bloquea el botón y un segundo envío no vuelve a llamar al servicio', async () => {
    vi.mocked(authService.cambiarContrasena).mockReturnValue(new Promise(() => {}));
    const { vista } = await montar();
    await escribir(vista, ACTUAL, NUEVA);

    await enviar(vista);
    await enviar(vista);

    expect(vista.find('button[type="submit"]').attributes('disabled')).toBeDefined();
    expect(authService.cambiarContrasena).toHaveBeenCalledTimes(1);
  });

  it('mientras se envía, el enlace «Volver a Mi Perfil» se ve desactivado y no deja salir de la página', async () => {
    vi.mocked(authService.cambiarContrasena).mockReturnValue(new Promise(() => {}));
    const { vista, router } = await montar();
    await escribir(vista, ACTUAL, NUEVA);
    await enviar(vista);

    const enlace = vista.find('a[href="/mi-perfil"]');
    expect(enlace.attributes('aria-disabled')).toBe('true');
    await enlace.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('cambiar-contrasena');
  });

  it('mientras se envía, ninguna otra navegación (menú, atrás) saca a la persona de la página', async () => {
    vi.mocked(authService.cambiarContrasena).mockReturnValue(new Promise(() => {}));
    const { vista, router } = await montar();
    await escribir(vista, ACTUAL, NUEVA);
    await enviar(vista);

    await router.push({ name: 'inicio' });

    expect(router.currentRoute.value.name).toBe('cambiar-contrasena');
  });

  it('sin envío en curso el enlace está activo y se puede salir', async () => {
    const { vista, router } = await montar();

    expect(vista.find('a[href="/mi-perfil"]').attributes('aria-disabled')).toBeUndefined();
    await router.push({ name: 'inicio' });

    expect(router.currentRoute.value.name).toBe('inicio');
  });

  it('tras un error del servidor se puede volver a salir', async () => {
    vi.mocked(authService.cambiarContrasena).mockRejectedValueOnce(
      error400('La contraseña actual es incorrecta'),
    );
    const { vista, router } = await montar();
    await escribir(vista, 'Equivocada1!', NUEVA);
    await enviar(vista);

    await router.push({ name: 'inicio' });

    expect(router.currentRoute.value.name).toBe('inicio');
  });

  it('«Cancelar» vuelve a Mi Perfil sin llamar al servicio', async () => {
    const { vista, router } = await montar();
    await escribir(vista, ACTUAL, NUEVA);

    await boton(vista, 'Cancelar').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('mi-perfil');
    expect(authService.cambiarContrasena).not.toHaveBeenCalled();
  });
});
