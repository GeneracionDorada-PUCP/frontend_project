import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';

import { usuariosService } from '../services/usuariosService';
import type { DocenteItem } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

const pestana = vi.hoisted(() => ({ valor: 'docente' }));

vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn<(destino: unknown) => Promise<void>>() }),
  useRoute: () => ({ query: { pestana: pestana.valor } }),
}));

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<() => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarCursosPorAnio: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
  },
}));

function montar(): VueWrapper {
  return mount(PersonalAdministrativoView, {
    global: { stubs: { teleport: true, RouterLink: true } },
  });
}

function pedidos(): number[] {
  return [
    usuariosService.listarDocentes,
    usuariosService.listarEstudiantes,
    usuariosService.listarApoderados,
    usuariosService.listarAdministrativos,
  ].map((funcion) => vi.mocked(funcion).mock.calls.length);
}

describe('Personal administrativo: una sola carga para las cuatro pestañas', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    pestana.valor = 'docente';
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarCursosPorAnio).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue({
      items: [],
      resumen: { directores: 1, administradores: 0 },
    });
  });

  it('abrir la pantalla en Administrativos pide cada lista una sola vez', async () => {
    pestana.valor = 'administrativo';
    montar();
    await flushPromises();

    expect(pedidos()).toEqual([1, 1, 1, 1]);
  });

  it('«Actualizar» de Administrativos vuelve a pedir las cuatro listas', async () => {
    pestana.valor = 'administrativo';
    const wrapper = montar();
    await flushPromises();

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Actualizar'))!
      .trigger('click');
    await flushPromises();

    expect(pedidos()).toEqual([2, 2, 2, 2]);
  });

  it('«Actualizar» de las pestañas de personas también vuelve a pedir Administrativos', async () => {
    const wrapper = montar();
    await flushPromises();

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Actualizar'))!
      .trigger('click');
    await flushPromises();

    expect(pedidos()).toEqual([2, 2, 2, 2]);
  });

  it('mientras se actualiza, la pestaña Administrativos muestra el cargador de la pantalla', async () => {
    pestana.valor = 'administrativo';
    let terminar: (valor: DocenteItem[]) => void = () => undefined;
    vi.mocked(usuariosService.listarDocentes).mockReturnValue(
      new Promise<DocenteItem[]>((resolver) => {
        terminar = resolver;
      }),
    );
    const wrapper = montar();
    await flushPromises();

    expect(wrapper.findComponent(BaseLoader).exists()).toBe(true);

    terminar([]);
    await flushPromises();

    expect(wrapper.findComponent(BaseLoader).exists()).toBe(false);
  });
});
