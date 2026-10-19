import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import SeccionesHorarioView from '@/modules/horarios/views/SeccionesHorarioView.vue';
import type { SeccionConEstadoHorario } from '@/modules/horarios/types/Horario';
import { configurarPermisos } from '@/shared/composables/usePermisos';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/armadoHorariosService');

function fila(id: string, nombre: string, estadoHorario: SeccionConEstadoHorario['estadoHorario']) {
  return {
    seccion: {
      id,
      nombre,
      gradoId: 'g1',
      gradoNombre: '1.° de Secundaria',
      anioEscolarId: 'a1',
      estadoAnio: 'POR_ABRIR' as const,
      aforo: 30,
    },
    estadoHorario,
  };
}

const montados: VueWrapper[] = [];

async function montar(roles: string[] = ['Administrador']) {
  configurarPermisos({ obtenerRoles: () => roles });
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/admin/horarios', name: 'admin-horarios', component: SeccionesHorarioView },
      {
        path: '/admin/horarios/:seccionId',
        name: 'admin-horario-seccion',
        component: { template: '<div />' },
      },
    ],
  });
  await router.push({ name: 'admin-horarios' });

  const wrapper = mount(SeccionesHorarioView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
    { id: 'a1', anio: 2026, activo: 'POR_ABRIR' },
    { id: 'a0', anio: 2025, activo: 'CERRADO' },
  ]);
  vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
    { id: 'g1', nombre: '1.° de Secundaria', vigente: true },
    { id: 'g2', nombre: '2.° de Secundaria', vigente: true },
  ]);
  vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([
    fila('s1', 'A', null),
    fila('s2', 'B', 'BORRADOR'),
    fila('s3', 'C', 'PUBLICADO'),
  ]);
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('SeccionesHorarioView', () => {
  it('lista las secciones del año por abrir con el estado de su horario', async () => {
    const { wrapper } = await montar();

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1', undefined);
    const filas = wrapper.findAll('tbody tr');
    expect(filas).toHaveLength(3);
    expect(filas[0]?.text()).toContain('Sección A');
    expect(filas[0]?.text()).toContain('Sin horario');
    expect(filas[1]?.text()).toContain('Borrador');
    expect(filas[2]?.text()).toContain('Aprobado');
  });

  it('el Administrador ve acciones de armado según el estado de cada horario', async () => {
    const { wrapper } = await montar();

    const acciones = wrapper.findAll('tbody button').map((b) => b.text());

    expect(acciones).toEqual(['Armar horario', 'Continuar armado', 'Ver horario']);
  });

  it('el Director solo puede ver los horarios', async () => {
    const { wrapper } = await montar(['Director']);

    const acciones = wrapper.findAll('tbody button').map((b) => b.text());

    expect(acciones).toEqual(['Ver', 'Ver horario', 'Ver horario']);
  });

  it('al filtrar por grado vuelve a pedir las secciones de ese grado', async () => {
    const { wrapper } = await montar();

    await wrapper.findAll('[role="combobox"]')[1]?.trigger('click');
    await wrapper
      .findAll('[role="option"]')
      .find((o) => o.text() === '2.° de Secundaria')
      ?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a1', 'g2');
  });

  it('al cambiar de año vuelve a pedir las secciones de ese año', async () => {
    const { wrapper } = await montar();

    await wrapper.findAll('[role="combobox"]')[0]?.trigger('click');
    await wrapper
      .findAll('[role="option"]')
      .find((o) => o.text().startsWith('2025'))
      ?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a0', undefined);
  });

  it('abre el horario de la sección elegida', async () => {
    const { wrapper, router } = await montar();

    await wrapper.findAll('tbody button')[1]?.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('admin-horario-seccion');
    expect(router.currentRoute.value.params.seccionId).toBe('s2');
  });

  it('avisa cuando no hay secciones', async () => {
    vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([]);

    const { wrapper } = await montar();

    expect(wrapper.text()).toContain('No hay secciones para el año y grado elegidos.');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('muestra el error cuando no se puede cargar', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockRejectedValue(new Error('x'));

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
  });
});
