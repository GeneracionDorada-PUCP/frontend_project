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
  it('expone el panel de Administración y la configuración del horario solo al Director, y los horarios solo al Administrador', async () => {
    const auth = useAuthStore();
    auth.usuario = {
      id: 'director-prueba',
      nombres: 'Director',
      apellidoPaterno: 'Prueba',
      apellidoMaterno: null,
      correo: 'director@example.test',
      roles: ['Director'],
    };
    auth.token = 'sesion-director';

    await router.push({ name: 'director-administracion' });
    expect(router.currentRoute.value.name).toBe('director-administracion');
    expect(router.hasRoute('director-personal-administrativo')).toBe(false);

    await router.push({ name: 'director-configuracion-horario' });
    expect(router.currentRoute.value.name).toBe('director-configuracion-horario');
    await router.push({ name: 'admin-horarios' });
    expect(router.currentRoute.value.name).toBe('no-autorizado');
    await router.push({ name: 'admin-horario-seccion', params: { seccionId: 's1' } });
    expect(router.currentRoute.value.name).toBe('no-autorizado');

    auth.usuario.roles = ['Administrador'];
    await router.push({ name: 'admin-horarios' });
    expect(router.currentRoute.value.name).toBe('admin-horarios');
    expect(router.hasRoute('admin-configuracion-horario')).toBe(false);
    await router.push({ name: 'director-configuracion-academica' });
    expect(router.currentRoute.value.name).toBe('no-autorizado');
    await router.push({ name: 'director-configuracion-horario' });
    expect(router.currentRoute.value.name).toBe('no-autorizado');
    await router.push({ name: 'director-administracion' });
    expect(router.currentRoute.value.name).toBe('no-autorizado');
  });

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
      ).toBe(true);
      const rutaAntes = router.currentRoute.value.name;
      if (rol === 'Administrador') {
        await router.push({ name: 'director-configuracion-academica' });
      }
      expect(router.currentRoute.value.name).toBe(
        rol === 'Administrador' ? 'no-autorizado' : rutaAntes,
      );
    },
  );

  it('redirige a login cuando no hay sesión', async () => {
    await router.push({ name: 'no-autorizado' });
    await router.push({ name: 'director-configuracion-secciones' });
    expect(router.currentRoute.value.name).toBe('login');
  });
});
