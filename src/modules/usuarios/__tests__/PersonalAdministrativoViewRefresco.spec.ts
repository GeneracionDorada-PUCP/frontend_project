import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';

import { usuariosService } from '../services/usuariosService';
import type { ApoderadoItem, DocenteItem, EstudianteItem } from '../types/usuarios';
import PersonalAdministrativoView from '../views/PersonalAdministrativoView.vue';

const INTERVALO = 60_000;

vi.mock('vue-router', async (importarOriginal) => ({
  ...(await importarOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn<(destino: unknown) => Promise<void>>() }),
  useRoute: () => ({ query: {} }),
}));

vi.mock('../services/usuariosService', () => ({
  usuariosService: {
    listarDocentes: vi.fn<(filtro?: unknown) => Promise<unknown>>(),
    listarEstudiantes: vi.fn<() => Promise<unknown>>(),
    listarApoderados: vi.fn<() => Promise<unknown>>(),
    listarCursos: vi.fn<() => Promise<unknown>>(),
    listarAniosEscolares: vi.fn<() => Promise<unknown>>(),
    listarAdministrativos: vi.fn<() => Promise<unknown>>(),
  },
}));

function docente(n: number): Record<string, unknown> {
  return {
    id: `doc-${n}`,
    personaId: `per-${n}`,
    codigoDocente: `DOC-00${n}`,
    fechaIngreso: '2024-01-01',
    activo: true,
    persona: {
      id: `per-${n}`,
      nombres: `Docente${n}`,
      apellidoPaterno: 'Prueba',
      dni: `4000000${n}`,
    },
    componentesCurriculares: [],
    docente_componente: [],
  };
}

const LISTA_ADMINISTRATIVOS = { items: [], resumen: { directores: 1, administradores: 1 } };

async function montar(): Promise<VueWrapper> {
  const wrapper = mount(PersonalAdministrativoView, {
    global: { stubs: { teleport: true, BaseModal: true } },
  });
  await vi.dynamicImportSettled();
  await flushPromises();
  return wrapper;
}

describe('PersonalAdministrativoView: actualización automática de las listas (CA-72)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
    vi.clearAllMocks();
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
      docente(1),
    ] as unknown as DocenteItem[]);
    vi.mocked(usuariosService.listarEstudiantes).mockResolvedValue([] as EstudianteItem[]);
    vi.mocked(usuariosService.listarApoderados).mockResolvedValue([] as ApoderadoItem[]);
    vi.mocked(usuariosService.listarCursos).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAniosEscolares).mockResolvedValue([]);
    vi.mocked(usuariosService.listarAdministrativos).mockResolvedValue(LISTA_ADMINISTRATIVOS);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('al entrar pide cada lista una sola vez y cambiar de pestaña no vuelve a pedirla', async () => {
    const wrapper = await montar();

    await wrapper.findAll('[role="tab"]')[1]!.trigger('click');
    await wrapper.findAll('[role="tab"]')[0]!.trigger('click');
    await flushPromises();

    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarEstudiantes).toHaveBeenCalledTimes(1);
    expect(usuariosService.listarApoderados).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });

  it('pasado el intervalo vuelve a pedir las cuatro listas, sin cargador ni aviso', async () => {
    const wrapper = await montar();

    await vi.advanceTimersByTimeAsync(INTERVALO + 1_000);

    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(2);
    expect(usuariosService.listarEstudiantes).toHaveBeenCalledTimes(2);
    expect(usuariosService.listarApoderados).toHaveBeenCalledTimes(2);
    expect(usuariosService.listarAdministrativos).toHaveBeenCalledTimes(2);
    expect(wrapper.findComponent(BaseLoader).exists()).toBe(false);
    wrapper.unmount();
  });

  it('el refresco trae los cambios de otra persona sin tocar nada', async () => {
    const wrapper = await montar();
    expect(wrapper.text()).not.toContain('Docente2');
    vi.mocked(usuariosService.listarDocentes).mockResolvedValue([
      docente(1),
      docente(2),
    ] as unknown as DocenteItem[]);

    await vi.advanceTimersByTimeAsync(INTERVALO + 1_000);
    await flushPromises();

    expect(wrapper.text()).toContain('Docente2');
    wrapper.unmount();
  });

  it('si el refresco falla no muestra error y conserva las listas anteriores', async () => {
    const wrapper = await montar();
    vi.mocked(usuariosService.listarDocentes).mockRejectedValue(new Error('sin conexión'));

    await vi.advanceTimersByTimeAsync(INTERVALO + 1_000);
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Docente1');
    wrapper.unmount();
  });

  it('«Actualizar» reinicia la cuenta: no se refresca otra vez poco después', async () => {
    const wrapper = await montar();
    await vi.advanceTimersByTimeAsync(INTERVALO - 10_000);

    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Actualizar'))!
      .trigger('click');
    await flushPromises();
    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(INTERVALO / 2);
    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('CA-73: mientras carga por primera vez los contadores no muestran un 0 que luego cambia', async () => {
    vi.mocked(usuariosService.listarDocentes).mockReturnValue(new Promise(() => undefined));
    const wrapper = mount(PersonalAdministrativoView, {
      global: { stubs: { teleport: true, BaseModal: true } },
    });
    await flushPromises();

    const pestanas = wrapper.findAll('[role="tab"]').slice(0, 3);
    for (const pestana of pestanas) {
      expect(pestana.find('.base-pestanas__insignia').exists()).toBe(false);
    }
    wrapper.unmount();
  });

  it('CA-73: con las listas cargadas, cada contador muestra su total', async () => {
    const wrapper = await montar();

    const cuentas = wrapper.findAll('[role="tab"]').map((p) => p.find('.base-pestanas__insignia').text());
    expect(cuentas).toEqual(['1', '0', '0', '0']);
    wrapper.unmount();
  });

  it('CA-73: al volver a la pantalla los contadores y las listas aparecen al instante y se actualizan en segundo plano', async () => {
    const primera = await montar();
    primera.unmount();
    vi.mocked(usuariosService.listarDocentes).mockReturnValue(new Promise(() => undefined));
    vi.mocked(usuariosService.listarEstudiantes).mockReturnValue(new Promise(() => undefined));

    const segunda = mount(PersonalAdministrativoView, {
      global: { stubs: { teleport: true, BaseModal: true } },
    });
    await flushPromises();

    expect(segunda.findAll('[role="tab"]')[0]!.find('.base-pestanas__insignia').text()).toBe('1');
    expect(segunda.text()).toContain('Docente1');
    expect(segunda.findComponent(BaseLoader).exists()).toBe(false);
    expect(usuariosService.listarDocentes).toHaveBeenCalledTimes(2);
    segunda.unmount();
  });

  it('al salir de la pantalla deja de refrescar', async () => {
    const wrapper = await montar();
    wrapper.unmount();
    vi.mocked(usuariosService.listarDocentes).mockClear();

    await vi.advanceTimersByTimeAsync(INTERVALO * 3);

    expect(usuariosService.listarDocentes).not.toHaveBeenCalled();
  });
});
