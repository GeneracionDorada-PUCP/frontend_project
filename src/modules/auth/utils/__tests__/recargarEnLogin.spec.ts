import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';

describe('recargarEnLogin', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('carga de nuevo la aplicación en la pantalla de inicio de sesión, para no arrastrar datos de la cuenta anterior', () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const router = createRouter({
      history: createMemoryHistory('/app/'),
      routes: [{ path: '/login', name: 'login', component: { template: '<div />' } }],
    });

    recargarEnLogin(router);

    expect(asignar).toHaveBeenCalledExactlyOnceWith('/app/login');
  });

  it('puede llevar el motivo y la pantalla a la que volver como parámetros de la dirección', () => {
    const asignar = vi.fn<(url: string) => void>();
    vi.stubGlobal('location', { assign: asignar });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/login', name: 'login', component: { template: '<div />' } }],
    });

    recargarEnLogin(router, { motivo: 'sesion-expirada', redirigir: '/tutor/asistencia' });

    expect(asignar).toHaveBeenCalledExactlyOnceWith(
      '/login?motivo=sesion-expirada&redirigir=/tutor/asistencia',
    );
  });
});
