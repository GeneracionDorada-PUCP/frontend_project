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
  extra: { gradoId?: string; gradoNombre?: string; anioId?: string } = {},
): SeccionConEstadoHorario {
  return {
    seccion: {
      id,
      nombre,
      gradoId: extra.gradoId ?? 'g1',
      gradoNombre: extra.gradoNombre ?? '1.° de Secundaria',
      anioEscolarId: extra.anioId ?? 'a1',
      estadoAnio: 'ACTIVO',
      aforo: 30,
    },
    estadoHorario,
  };
}

/** 2026 (año activo): A, B y C en 1.°, y A en 2.°. 2027: una sección. 2025: ninguna. */
const SECCIONES: Record<string, SeccionConEstadoHorario[]> = {
  a1: [
    fila('s1', 'A', null),
    fila('s2', 'B', 'BORRADOR'),
    fila('s3', 'C', 'PUBLICADO'),
    fila('s4', 'A', 'PUBLICADO', { gradoId: 'g2', gradoNombre: '2.° de Secundaria' }),
  ],
  a2: [fila('s5', 'A', null, { anioId: 'a2' })],
};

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

function boton(wrapper: VueWrapper, texto: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(texto))!;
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
  // El servidor entrega las secciones por año.
  vi.mocked(armadoHorariosService.listarSecciones).mockImplementation(
    async (anioId) => SECCIONES[anioId] ?? [],
  );
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('SeccionesHorarioView: se pide solo el año elegido y se filtra en memoria', () => {
  it('CA-82: al abrir pide solo las secciones del año activo', async () => {
    const wrapper = await montar();

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1');
    expect(filas(wrapper)).toHaveLength(4);
    expect(wrapper.text()).toContain('2026');
  });

  it('CA-82: ya no hay botón «Buscar»', async () => {
    const wrapper = await montar();

    expect(wrapper.findAll('button').some((b) => b.text().includes('Buscar'))).toBe(false);
    expect(wrapper.find('form').exists()).toBe(false);
  });

  it('CA-82: cambiar el grado o la sección filtra al instante: sin pedir nada, sin cargadores', async () => {
    const wrapper = await montar();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await elegir(wrapper, 'Grado', '2.° de Secundaria');
    expect(filas(wrapper)).toHaveLength(1);
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);

    await elegir(wrapper, 'Grado', 'Todos los grados');
    await elegir(wrapper, 'Sección', 'Sección C');
    expect(filas(wrapper)).toHaveLength(1);
    expect(filas(wrapper)[0]).toContain('Sección C');
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);

    expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
  });

  it('CA-82: un año nuevo se pide una vez y los ya vistos aparecen al instante', async () => {
    const wrapper = await montar();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await elegir(wrapper, 'Año escolar', '2027');
    expect(filas(wrapper)).toHaveLength(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a2');

    await elegir(wrapper, 'Año escolar', '2026');
    expect(filas(wrapper)).toHaveLength(4);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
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
    ['Aprobado', 2],
    ['Borrador', 1],
    ['Sin horario', 1],
  ])('CA-83: «%s» deja solo las secciones con ese estado', async (opcion, cantidad) => {
    const wrapper = await montar();

    await elegir(wrapper, 'Estado', opcion);

    expect(filas(wrapper)).toHaveLength(cantidad);
  });

  it('CA-83: «Todos los estados» vuelve a mostrar todas', async () => {
    const wrapper = await montar();
    await elegir(wrapper, 'Estado', 'Borrador');

    await elegir(wrapper, 'Estado', 'Todos los estados');

    expect(filas(wrapper)).toHaveLength(4);
  });

  it('CA-83: el filtro de estado se combina con el grado y con la sección', async () => {
    const wrapper = await montar();
    await elegir(wrapper, 'Estado', 'Borrador');
    await elegir(wrapper, 'Grado', '1.° de Secundaria');

    await elegir(wrapper, 'Sección', 'Sección A');

    expect(filas(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain('No hay secciones para los filtros elegidos');
  });
});

describe('SeccionesHorarioView: sin año activo', () => {
  it('CA-82: no muestra secciones y pide elegir el año', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      { id: 'a2', anio: 2027, activo: 'POR_ABRIR' },
      { id: 'a0', anio: 2025, activo: 'CERRADO' },
    ]);

    const wrapper = await montar();

    expect(filas(wrapper)).toHaveLength(0);
    expect(wrapper.text()).toContain('Seleccione el año escolar');
  });
});

describe('SeccionesHorarioView: Actualizar y Limpiar filtros', () => {
  it('CA-84: «Actualizar» vuelve a pedir años, grados y las secciones del año elegido', async () => {
    const wrapper = await montar();
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockClear();
    vi.mocked(estructuraEscolarService.listarGradosVigentes).mockClear();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();

    expect(estructuraEscolarService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(estructuraEscolarService.listarGradosVigentes).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1');
    expect(filas(wrapper)).toHaveLength(4);
  });

  it('CA-84: si «Actualizar» falla muestra el error y deja la lista que ya había', async () => {
    const wrapper = await montar();
    vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin conexión'));

    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();

    expect(wrapper.find('.secciones__alerta').exists()).toBe(true);
    expect(filas(wrapper)).toHaveLength(4);
  });

  it('CA-89: «Actualizar» muestra el cargador sobre la tabla mientras vuelve a pedir los datos', async () => {
    const wrapper = await montar();
    let terminar: (lista: SeccionConEstadoHorario[]) => void = () => undefined;
    vi.mocked(armadoHorariosService.listarSecciones).mockImplementation((anioId) =>
      anioId === 'a1'
        ? new Promise((resolver) => {
            terminar = resolver;
          })
        : Promise.resolve([]),
    );

    await boton(wrapper, 'Actualizar').trigger('click');

    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(filas(wrapper)).toHaveLength(0);

    terminar([fila('s2', 'B', 'BORRADOR')]);
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(filas(wrapper)).toHaveLength(1);
  });

  it('CA-85: «Limpiar filtros» está apagado mientras estén los filtros de apertura', async () => {
    const wrapper = await montar();

    expect(boton(wrapper, 'Limpiar filtros').attributes('disabled')).toBeDefined();

    await elegir(wrapper, 'Estado', 'Borrador');

    expect(boton(wrapper, 'Limpiar filtros').attributes('disabled')).toBeUndefined();
  });

  it('CA-85: «Limpiar filtros» vuelve al año activo y a todas las secciones y estados', async () => {
    const wrapper = await montar();
    await elegir(wrapper, 'Año escolar', '2027');
    await elegir(wrapper, 'Estado', 'Borrador');

    await boton(wrapper, 'Limpiar filtros').trigger('click');
    await flushPromises();

    expect(filas(wrapper)).toHaveLength(4);
    expect(wrapper.findAll('[role="combobox"]')[POSICION.Estado]!.text()).toContain(
      'Todos los estados',
    );
    expect(wrapper.findAll('[role="combobox"]')[POSICION['Año escolar']]!.text()).toContain('2026');
    expect(boton(wrapper, 'Limpiar filtros').attributes('disabled')).toBeDefined();
  });

  it('CA-86: la lista se actualiza sola pasado un minuto, sin cargador y sin vaciar la tabla', async () => {
    vi.useFakeTimers();
    try {
      const wrapper = await montar();
      vi.mocked(armadoHorariosService.listarSecciones).mockClear();

      await vi.advanceTimersByTimeAsync(61_000);

      expect(armadoHorariosService.listarSecciones).toHaveBeenCalled();
      expect(wrapper.find('[role="status"]').exists()).toBe(false);
      expect(filas(wrapper)).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('SeccionesHorarioView: el selector de sección', () => {
  const seccion = (wrapper: VueWrapper) => wrapper.findAll('[role="combobox"]')[POSICION.Sección]!;

  it('CA-87: se puede elegir apenas hay año, sin elegir antes un grado', async () => {
    const wrapper = await montar();

    expect(seccion(wrapper).attributes('disabled')).toBeUndefined();
  });

  it('CA-87: ofrece cada nombre de sección una sola vez, aunque exista en varios grados', async () => {
    const wrapper = await montar();

    await seccion(wrapper).trigger('click');

    expect(wrapper.findAll('[role="option"]').map((o) => o.text())).toEqual([
      'Todas las secciones',
      'Sección A',
      'Sección B',
      'Sección C',
    ]);
  });

  it('CA-87: elegir «Sección A» deja la A de todos los grados', async () => {
    const wrapper = await montar();

    await elegir(wrapper, 'Sección', 'Sección A');

    expect(filas(wrapper)).toHaveLength(2);
  });

  it('CA-87: con un grado elegido solo ofrece las secciones de ese grado', async () => {
    const wrapper = await montar();

    await elegir(wrapper, 'Grado', '2.° de Secundaria');
    await seccion(wrapper).trigger('click');

    expect(wrapper.findAll('[role="option"]').map((o) => o.text())).toEqual([
      'Todas las secciones',
      'Sección A',
    ]);
  });
});
