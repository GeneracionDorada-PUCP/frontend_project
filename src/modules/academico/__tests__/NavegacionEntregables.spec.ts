import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rutasAcademicoPrivadas } from '../rutas';
import { rutasPlaceholder } from '@/modules/auth/rutas-placeholder';
import { authService } from '@/modules/auth/services/authService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import MenuPrincipalView from '@/modules/auth/views/MenuPrincipalView.vue';
import AppSidebar from '@/shared/components/layout/AppSidebar.vue';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Accesos existentes a AC09 / AC10', () => {
  it('tras login Docente, Inicio y sidebar llevan a Mis cursos con las rutas existentes', async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    vi.spyOn(authService, 'login').mockResolvedValue({
      access_token: 'token-unitario',
      usuario: {
        id: 'cuenta-docente',
        nombres: 'Docente',
        apellidoPaterno: 'Prueba',
        apellidoMaterno: null,
        correo: 'docente@example.com',
        roles: ['Docente'],
      },
    });
    const auth = useAuthStore();
    await auth.login('docente@example.com', 'clave-unitaria');
    expect(auth.roles).toEqual(['Docente']);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/inicio', name: 'inicio', component: { template: '<div />' } },
        { path: '/', children: [...rutasAcademicoPrivadas, ...rutasPlaceholder] },
      ],
    });
    await router.push('/inicio');
    const inicio = mount(MenuPrincipalView, { global: { plugins: [pinia, router] } });
    const sidebar = mount(AppSidebar, {
      props: { nombreInstitucion: 'Colegio', roles: ['Docente'] },
      global: { plugins: [pinia, router] },
    });
    try {
      const navegar = vi.spyOn(router, 'push');
      const tarjeta = inicio
        .findAll('.tarjeta-dashboard')
        .find((t) => t.text().includes('Mis cursos'))!;
      await tarjeta.trigger('click');
      await navegar.mock.results[0]!.value;
      await flushPromises();
      expect(router.currentRoute.value.name).toBe('docente-cursos-entregables');
      await router.push('/inicio');
      navegar.mockClear();
      const enlace = sidebar.findAll('a').find((a) => a.text() === 'Mis cursos')!;
      await enlace.trigger('click');
      await navegar.mock.results[0]!.value;
      await flushPromises();
      expect(router.currentRoute.value.name).toBe('docente-cursos-entregables');
      expect(router.currentRoute.value.meta.roles).toEqual(['Docente', 'Tutor']);
      await router.push('/docente/rendimiento/asignacion-a');
      expect(router.currentRoute.value.name).toBe('docente-registro-entregables');
      expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
    } finally {
      inicio.unmount();
      sidebar.unmount();
    }
  }, 15000);

  it('conserva las rutas de Registro de notas y de Administración del Director', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', children: [...rutasAcademicoPrivadas, ...rutasPlaceholder] }],
    });
    await router.push({ name: 'docente-entregables' });
    expect(router.currentRoute.value.meta.roles).toContain('Docente');
    expect(router.currentRoute.value.name).toBe('docente-entregables');
    await router.push({ name: 'director-administracion' });
    expect(router.currentRoute.value.name).toBe('director-administracion');
    expect(router.currentRoute.value.meta.roles).toContain('Director');
  }, 15000);

  it('reserva la libreta de mi secciÃ³n exclusivamente al Tutor', () => {
    const ruta = rutasAcademicoPrivadas.find((item) => item.name === 'docente-libreta');

    expect(ruta?.meta?.roles).toEqual(['Tutor']);
    expect(ruta?.meta?.menuRoles).toEqual(['Tutor']);
  });
});
