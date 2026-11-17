import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { crearAlSesionInvalida } from '@/modules/auth/utils/crearAlSesionInvalida';

async function crearRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: { template: '<div />' } },
      { path: '/tutor/asistencia', name: 'tutor-asistencia', component: { template: '<div />' } },
    ],
  });
  await router.push('/tutor/asistencia');
  return router;
}

describe('crearAlSesionInvalida', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('con una sesión abierta cierra solo el token que falló y recarga en el login con el aviso de sesión vencida', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const limpiarSesion = vi.fn<(token: string) => void>();
    const alSesionInvalida = crearAlSesionInvalida(
      { estaAutenticado: true, limpiarSesion },
      await crearRouter(),
    );

    alSesionInvalida('token-viejo');

    expect(limpiarSesion).toHaveBeenCalledExactlyOnceWith('token-viejo');
    expect(asignar).toHaveBeenCalledExactlyOnceWith(
      '/login?motivo=sesion-expirada&redirigir=/tutor/asistencia',
    );
  });

  it('si el servidor dice que la sesión fue cerrada, el aviso lo indica', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const alSesionInvalida = crearAlSesionInvalida(
      { estaAutenticado: true, limpiarSesion: vi.fn<(token: string) => void>() },
      await crearRouter(),
    );

    alSesionInvalida('token-viejo', 'SESION_CERRADA');

    expect(asignar).toHaveBeenCalledExactlyOnceWith(
      '/login?motivo=sesion-cerrada&redirigir=/tutor/asistencia',
    );
  });

  it('CA-71: si el servidor dice que la cuenta fue bloqueada, el aviso lo indica', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const limpiarSesion = vi.fn<(token: string) => void>();
    const alSesionInvalida = crearAlSesionInvalida(
      { estaAutenticado: true, limpiarSesion },
      await crearRouter(),
    );

    alSesionInvalida('token-viejo', 'CUENTA_BLOQUEADA');

    expect(limpiarSesion).toHaveBeenCalledExactlyOnceWith('token-viejo');
    expect(asignar).toHaveBeenCalledExactlyOnceWith(
      '/login?motivo=cuenta-bloqueada&redirigir=/tutor/asistencia',
    );
  });

  it('sin token enviado (por ejemplo, una clave errónea en el login) no borra nada ni recarga', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const limpiarSesion = vi.fn<(token: string) => void>();
    const alSesionInvalida = crearAlSesionInvalida(
      { estaAutenticado: false, limpiarSesion },
      await crearRouter(),
    );

    alSesionInvalida(null);

    expect(limpiarSesion).not.toHaveBeenCalled();
    expect(asignar).not.toHaveBeenCalled();
  });
});
