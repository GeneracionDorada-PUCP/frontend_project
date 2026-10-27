import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import router from '@/router';
import { useAuthStore } from '@/modules/auth/stores/authStore';

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});
afterEach(() => localStorage.clear());

describe('Acceso real a CF-H07', () => {
  it.each(['Director', 'Administrador', 'Docente', 'Tutor', 'Estudiante', 'Apoderado'])(
    'aplica el permiso de Director al rol %s sin una nueva entrada de menú',
    async (rol) => {
      const auth = useAuthStore();
      auth.usuario = {
        id: 'usuario-prueba',
        nombres: 'Persona',
        apellidoPaterno: 'Prueba',
        apellidoMaterno: null,
        correo: 'persona@example.test',
        roles: [rol],
      };
      auth.token = 'sesion-exclusiva-de-test';
      await router.push({ name: 'no-autorizado' });
      await router.push({
        name: 'director-configuracion-secciones',
        query: { anio: 'seleccion-prueba' },
      });
      expect(router.currentRoute.value.name).toBe(
        rol === 'Director' ? 'director-configuracion-secciones' : 'no-autorizado',
      );
      expect(
        router.getRoutes().filter((r) => r.name === 'director-configuracion-secciones'),
      ).toHaveLength(1);
      expect(router.resolve({ name: 'director-configuracion-secciones' }).path).toBe(
        '/director/administracion/secciones',
      );
      expect(
        router.getRoutes().find((r) => r.name === 'director-configuracion-secciones')?.meta.menu,
      ).not.toBe(true);
      if (rol === 'Administrador') {
        await router.push({ name: 'director-configuracion-academica' });
        expect(router.currentRoute.value.name).toBe('director-configuracion-academica');
      }
    },
  );

  it('redirige a login cuando no hay sesión', async () => {
    await router.push({ name: 'no-autorizado' });
    await router.push({ name: 'director-configuracion-secciones' });
    expect(router.currentRoute.value.name).toBe('login');
  });
});
