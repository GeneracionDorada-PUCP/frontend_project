import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import router from '@/router';
import { useAuthStore } from '@/modules/auth/stores/authStore';

beforeEach(() => {
  localStorage.clear();
  setActivePinia(createPinia());
});
afterEach(() => localStorage.clear());

describe('Acceso a inscripción administrativa por el router real', () => {
  it.each(['Director', 'Administrador', 'Docente', 'Tutor', 'Estudiante', 'Apoderado'])(
    'controla el acceso del rol %s',
    async (rol) => {
      const auth = useAuthStore();
      auth.usuario = {
        id: 'cuenta-prueba',
        nombres: 'Usuario',
        apellidoPaterno: 'Prueba',
        apellidoMaterno: null,
        correo: 'prueba@example.com',
        roles: [rol],
      };
      auth.token = 'token-prueba';
      await router.push({ name: 'no-autorizado' });
      await router.push({ name: 'admin-matricula-nuevo' });
      expect(router.currentRoute.value.name).toBe(
        ['Director', 'Administrador'].includes(rol) ? 'admin-matricula-nuevo' : 'no-autorizado',
      );
    },
    15000,
  );
});
