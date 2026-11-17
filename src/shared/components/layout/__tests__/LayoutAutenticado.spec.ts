import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import LayoutAutenticado from '@/shared/components/layout/LayoutAutenticado.vue';
import { useInstitucionStore } from '@/shared/stores/useInstitucionStore';

vi.mock('@/modules/auth/utils/recargarEnLogin', () => ({
  recargarEnLogin: vi.fn<() => void>(),
}));

const Vacio = defineComponent({ render: () => h('div') });
// Reemplaza el layout real por un botón que emite el cierre de sesión.
const AppLayoutFalso = defineComponent({
  props: { nombreInstitucion: { type: String, default: '' } },
  emits: ['cerrarSesion'],
  setup:
    (_, { emit }) =>
    () =>
      h('button', { onClick: () => emit('cerrarSesion') }, 'Salir'),
});

describe('LayoutAutenticado', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('al cerrar sesión cierra la sesión y recarga la aplicación en el inicio de sesión', async () => {
    const authStore = useAuthStore();
    vi.spyOn(authStore, 'logout').mockResolvedValue();
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/login', name: 'login', component: Vacio }],
    });
    const vista = mount(LayoutAutenticado, {
      global: { plugins: [router], stubs: { AppLayout: AppLayoutFalso } },
    });

    await vista.find('button').trigger('click');
    await flushPromises();

    expect(authStore.logout).toHaveBeenCalledOnce();
    expect(recargarEnLogin).toHaveBeenCalledWith(router);
  });

  it('le pasa al menú el nombre de la institución del store', () => {
    useInstitucionStore().nombre = 'Colegio de Prueba';
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: Vacio }],
    });
    const vista = mount(LayoutAutenticado, {
      global: { plugins: [router], stubs: { AppLayout: AppLayoutFalso } },
    });

    expect(vista.findComponent(AppLayoutFalso).props('nombreInstitucion')).toBe(
      'Colegio de Prueba',
    );
  });

  describe('aviso de sesión por vencer', () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    function montarLayout() {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: '/', component: Vacio }],
      });
      return mount(LayoutAutenticado, {
        global: {
          plugins: [router],
          stubs: { AppLayout: AppLayoutFalso, ModalSesionPorVencer: true },
        },
      });
    }

    it('no se muestra mientras la sesión avanzada esté apagada, que es lo habitual', () => {
      // No depende del .env de quien corre la prueba: se apaga a propósito
      vi.stubEnv('VITE_SESION_AVANZADA', 'false');

      const vista = montarLayout();

      expect(vista.findComponent({ name: 'ModalSesionPorVencer' }).exists()).toBe(false);
    });

    it('se muestra con VITE_SESION_AVANZADA=true', () => {
      vi.stubEnv('VITE_SESION_AVANZADA', 'true');

      const vista = montarLayout();

      expect(vista.findComponent({ name: 'ModalSesionPorVencer' }).exists()).toBe(true);
    });
  });
});
