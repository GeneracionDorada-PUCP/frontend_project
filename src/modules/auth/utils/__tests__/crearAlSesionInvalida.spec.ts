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

  it('con una sesión abierta la cierra y recarga en el login con el aviso de sesión vencida y la pantalla de origen', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const limpiarSesion = vi.fn<() => void>();
    const alSesionInvalida = crearAlSesionInvalida(
      { estaAutenticado: true, limpiarSesion },
      await crearRouter(),
    );

    alSesionInvalida();

    expect(limpiarSesion).toHaveBeenCalledOnce();
    expect(asignar).toHaveBeenCalledExactlyOnceWith(
      '/login?motivo=sesion-expirada&redirigir=/tutor/asistencia',
    );
  });

  it('sin sesión abierta (por ejemplo, una clave errónea en el login) no recarga ni borra lo escrito', async () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const limpiarSesion = vi.fn<() => void>();
    const alSesionInvalida = crearAlSesionInvalida(
      { estaAutenticado: false, limpiarSesion },
      await crearRouter(),
    );

    alSesionInvalida();

    expect(limpiarSesion).toHaveBeenCalledOnce();
    expect(asignar).not.toHaveBeenCalled();
  });
});
