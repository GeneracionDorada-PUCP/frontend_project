import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { defineComponent, h } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/modules/auth/stores/authStore';
import { recargarEnLogin } from '@/modules/auth/utils/recargarEnLogin';
import LayoutAutenticado from '@/shared/components/layout/LayoutAutenticado.vue';

vi.mock('@/modules/auth/utils/recargarEnLogin', () => ({
  recargarEnLogin: vi.fn<() => void>(),
}));

const Vacio = defineComponent({ render: () => h('div') });
// Reemplaza el layout real por un botón que emite el cierre de sesión.
const AppLayoutFalso = defineComponent({
  emits: ['cerrarSesion'],
  setup: (_, { emit }) => () => h('button', { onClick: () => emit('cerrarSesion') }, 'Salir'),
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
});
