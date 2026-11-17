import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import SeccionesHorarioView from '@/modules/horarios/views/SeccionesHorarioView.vue';
import type { SeccionConEstadoHorario } from '@/modules/horarios/types/Horario';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/armadoHorariosService');

function fila(
  id: string,
  nombre: string,
  estadoHorario: SeccionConEstadoHorario['estadoHorario'],
): SeccionConEstadoHorario {
  return {
    seccion: {
      id,
      nombre,
      gradoId: 'g1',
      gradoNombre: '1.° de Secundaria',
      anioEscolarId: 'a1',
      estadoAnio: 'ACTIVO',
      aforo: 30,
    },
    estadoHorario,
  };
}

const TRES_SECCIONES = [
  fila('s1', 'A', null),
  fila('s2', 'B', 'BORRADOR'),
  fila('s3', 'C', 'PUBLICADO'),
];

const montados: VueWrapper[] = [];

async function montar(): Promise<VueWrapper> {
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
  return wrapper;
}

const POSICION = { 'Año escolar': 0, Grado: 1, Sección: 2, Estado: 3 } as const;

/** Abre la lista desplegable del filtro indicado (por su posición en la barra) y elige una opción. */
async function elegir(
  wrapper: VueWrapper,
  filtro: keyof typeof POSICION,
  opcion: string,
): Promise<void> {
  await wrapper.findAll('[role="combobox"]')[POSICION[filtro]]!.trigger('click');
  await wrapper
    .findAll('[role="option"]')
    .find((o) => o.text().startsWith(opcion))!
    .trigger('click');
  await flushPromises();
}

function filas(wrapper: VueWrapper): string[] {
  return wrapper.findAll('tbody tr').map((f) => f.text());
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
    { id: 'a0', anio: 2025, activo: 'CERRADO' },
    { id: 'a1', anio: 2026, activo: 'ACTIVO' },
    { id: 'a2', anio: 2027, activo: 'POR_ABRIR' },
  ]);
  vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
    { id: 'g1', nombre: '1.° de Secundaria', vigente: true },
    { id: 'g2', nombre: '2.° de Secundaria', vigente: true },
  ]);
  vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue(TRES_SECCIONES);
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('SeccionesHorarioView: la lista se actualiza sola', () => {
  it('CA-82: al abrir elige el año activo y lista todas sus secciones sin pulsar nada', async () => {
    const wrapper = await montar();

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1', undefined);
    expect(filas(wrapper)).toHaveLength(3);
    expect(wrapper.text()).toContain('2026');
  });

  it('CA-82: ya no hay botón «Buscar»', async () => {
    const wrapper = await montar();

    expect(wrapper.findAll('button').some((b) => b.text().includes('Buscar'))).toBe(false);
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('CA-82: cambiar el grado actualiza la lista sin pulsar nada', async () => {
    const wrapper = await montar();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();
    vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([
      fila('s2', 'B', 'BORRADOR'),
    ]);

    await elegir(wrapper, 'Grado', '2.° de Secundaria');

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1', 'g2');
    expect(filas(wrapper)).toHaveLength(1);
  });

  it('CA-82: elegir una sección deja solo esa fila', async () => {
    const wrapper = await montar();

    await elegir(wrapper, 'Sección', '1.° de Secundaria · Sección C');

    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain('Sección C');
  });

  it('CA-82: cambiar el año lista las secciones de ese año', async () => {
    const wrapper = await montar();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await elegir(wrapper, 'Año escolar', '2027');

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a2', undefined);
  });

  it('CA-82: mientras actualiza, las filas que ya se ven siguen en pantalla', async () => {
    const wrapper = await montar();
    let terminar: (lista: SeccionConEstadoHorario[]) => void = () => undefined;
    vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
      new Promise((resolver) => {
        terminar = resolver;
      }),
    );

    await elegir(wrapper, 'Estado', 'Borrador');

    expect(filas(wrapper)).toHaveLength(3);
    terminar([fila('s2', 'B', 'BORRADOR')]);
    await flushPromises();
    expect(filas(wrapper)).toHaveLength(1);
  });

  it('CA-82: una respuesta atrasada no pisa la más reciente', async () => {
    const wrapper = await montar();
    let terminarLenta: (lista: SeccionConEstadoHorario[]) => void = () => undefined;
    const lenta = new Promise<SeccionConEstadoHorario[]>((resolver) => {
      terminarLenta = resolver;
    });
    vi.mocked(armadoHorariosService.listarSecciones).mockImplementation((_anio, grado) =>
      grado === 'g1' ? lenta : Promise.resolve([fila('s3', 'C', 'PUBLICADO')]),
    );

    await elegir(wrapper, 'Grado', '1.° de Secundaria');
    await elegir(wrapper, 'Grado', '2.° de Secundaria');
    terminarLenta(TRES_SECCIONES);
    await flushPromises();

    expect(filas(wrapper)).toHaveLength(1);
  });
});

describe('SeccionesHorarioView: filtro por estado del horario', () => {
  it('CA-83: el selector «Estado» ofrece todos, aprobado, borrador y sin horario', async () => {
    const wrapper = await montar();

    await wrapper.findAll('[role="combobox"]')[POSICION.Estado]!.trigger('click');

    expect(wrapper.findAll('[role="option"]').map((o) => o.text())).toEqual([
      'Todos los estados',
      'Aprobado',
      'Borrador',
      'Sin horario',
    ]);
  });

  it.each([
    ['Aprobado', 's3'],
    ['Borrador', 's2'],
    ['Sin horario', 's1'],
  ])('CA-83: «%s» deja solo las secciones con ese estado', async (opcion, id) => {
    const wrapper = await montar();

    await elegir(wrapper, 'Estado', opcion);

    const esperada = TRES_SECCIONES.find((f) => f.seccion.id === id)!;
    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain(`Sección ${esperada.seccion.nombre}`);
  });

  it('CA-83: «Todos los estados» vuelve a mostrar todas', async () => {
    const wrapper = await montar();
    await elegir(wrapper, 'Estado', 'Borrador');

    await elegir(wrapper, 'Estado', 'Todos los estados');

    expect(filas(wrapper)).toHaveLength(3);
  });

  it('CA-83: el filtro de estado se combina con el grado y con la sección', async () => {
    const wrapper = await montar();
    await elegir(wrapper, 'Estado', 'Borrador');

    await elegir(wrapper, 'Sección', '1.° de Secundaria · Sección A');

    expect(filas(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain('No hay secciones para los filtros elegidos');
  });
});

describe('SeccionesHorarioView: sin año activo', () => {
  it('CA-82: no busca nada y pide elegir el año', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      { id: 'a2', anio: 2027, activo: 'POR_ABRIR' },
      { id: 'a0', anio: 2025, activo: 'CERRADO' },
    ]);

    const wrapper = await montar();

    expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Seleccione el año escolar');
  });
});
