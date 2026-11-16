import { createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';

import { elegirDestinoTrasLogin } from '@/modules/auth/utils/elegirDestinoTrasLogin';

const Vacio = { template: '<div />' };

function crearRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: Vacio },
      { path: '/admin/horarios', component: Vacio, meta: { roles: ['Administrador'] } },
      { path: '/tutor/asistencia', component: Vacio, meta: { roles: ['Tutor'] } },
      { path: '/perfil', component: Vacio },
    ],
  });
}

describe('elegirDestinoTrasLogin', () => {
  it('sin pantalla de origen va al inicio', () => {
    expect(elegirDestinoTrasLogin(crearRouter(), undefined, ['Tutor'])).toEqual({ name: 'inicio' });
  });

  it('vuelve a la pantalla de origen si la cuenta tiene el rol que pide', () => {
    expect(elegirDestinoTrasLogin(crearRouter(), '/tutor/asistencia', ['Tutor'])).toBe(
      '/tutor/asistencia',
    );
  });

  it('vuelve a una pantalla que no pide ningún rol', () => {
    expect(elegirDestinoTrasLogin(crearRouter(), '/perfil', ['Tutor'])).toBe('/perfil');
  });

  it('si la cuenta no tiene el rol de la pantalla de origen (otra cuenta entró), va al inicio', () => {
    expect(elegirDestinoTrasLogin(crearRouter(), '/admin/horarios', ['Tutor'])).toEqual({
      name: 'inicio',
    });
  });

  it('una cuenta con varios roles entra si alguno sirve', () => {
    expect(
      elegirDestinoTrasLogin(crearRouter(), '/admin/horarios', ['Tutor', 'Administrador']),
    ).toBe('/admin/horarios');
  });

  it('una dirección que no corresponde a ninguna pantalla va al inicio', () => {
    expect(elegirDestinoTrasLogin(crearRouter(), '/no-existe', ['Tutor'])).toEqual({
      name: 'inicio',
    });
  });
});
