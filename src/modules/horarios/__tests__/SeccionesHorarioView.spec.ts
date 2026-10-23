import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import SeccionesHorarioView from '@/modules/horarios/views/SeccionesHorarioView.vue';
import type { SeccionConEstadoHorario } from '@/modules/horarios/types/Horario';
import { configurarPermisos } from '@/shared/composables/usePermisos';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/armadoHorariosService');

function fila(
  id: string,
  nombre: string,
  estadoHorario: SeccionConEstadoHorario['estadoHorario'],
  gradoNombre = '1.° de Secundaria',
) {
  return {
    seccion: {
      id,
      nombre,
      gradoId: 'g1',
      gradoNombre,
      anioEscolarId: 'a1',
      estadoAnio: 'POR_ABRIR' as const,
      aforo: 30,
    },
    estadoHorario,
  };
}

const montados: VueWrapper[] = [];

async function montar(roles: string[] = ['Administrador'], query: Record<string, string> = {}) {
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
  await router.push({ name: 'admin-horarios', query });

  const wrapper = mount(SeccionesHorarioView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router };
}

/** Abre la lista desplegable número `posicion` (0 año, 1 grado, 2 sección) y elige una opción. */
async function elegir(wrapper: VueWrapper, posicion: number, texto: string): Promise<void> {
  await wrapper.findAll('[role="combobox"]')[posicion]?.trigger('click');
  await wrapper
    .findAll('[role="option"]')
    .find((o) => o.text().startsWith(texto))
    ?.trigger('click');
  await flushPromises();
}

/** Etiquetas de las opciones de la lista abierta, sin la pastilla de estado. */
function etiquetasDeOpciones(wrapper: VueWrapper): string[] {
  return wrapper.findAll('[role="option"]').map((o) => o.find('.base-select__texto-opcion').text());
}

async function buscar(wrapper: VueWrapper): Promise<void> {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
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
  it('muestra el encabezado y los tres selectores con su botón Buscar', async () => {
    const { wrapper } = await montar();

    expect(wrapper.find('h1').text()).toBe('Horario Escolar Semanal');
    const etiquetas = wrapper.findAll('label').map((l) => l.text().replace('*', '').trim());
    expect(etiquetas).toEqual(['Año académico', 'Grado', 'Sección']);
    expect(wrapper.find('button[type="submit"]').text()).toBe('Buscar');
  });

  it('la ruta de navegación es Inicio > Horarios, con Horarios como página actual', async () => {
    const { wrapper } = await montar();

    const migas = wrapper.findAll('.page-header__miga');

    expect(migas.map((m) => m.text())).toEqual(['Inicio', 'Horarios']);
    expect(migas[0]?.find('a').exists()).toBe(true);
    expect(wrapper.find('[aria-current="page"]').text()).toBe('Horarios');
  });

  it('solo el año académico es obligatorio', async () => {
    const { wrapper } = await montar();

    const obligatorias = wrapper.findAll('[aria-required="true"]');

    expect(obligatorias).toHaveLength(1);
  });

  it('al inicio no muestra ninguna sección: pide buscar', async () => {
    const { wrapper } = await montar();

    expect(wrapper.text()).toContain('No se ha seleccionado ningún horario');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
  });

  it('buscar sin año académico lo pide y no consulta', async () => {
    const { wrapper } = await montar();

    await buscar(wrapper);

    expect(wrapper.text()).toContain('Seleccione el año académico');
    expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('buscar solo con el año lista todas las secciones con el estado de su horario', async () => {
    const { wrapper } = await montar();

    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    const filas = wrapper.findAll('tbody tr');
    expect(filas).toHaveLength(3);
    expect(filas[0]?.text()).toContain('Sección A');
    expect(filas[0]?.text()).toContain('Sin horario');
    expect(filas[1]?.text()).toContain('Borrador');
    expect(filas[2]?.text()).toContain('Aprobado');
  });

  it('elegir un filtro no muestra resultados hasta pulsar Buscar', async () => {
    const { wrapper } = await montar();

    await elegir(wrapper, 0, '2026');

    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.text()).toContain('No se ha seleccionado ningún horario');
  });

  it('las opciones del año muestran su estado como pastilla, no entre paréntesis', async () => {
    const { wrapper } = await montar();

    await wrapper.findAll('[role="combobox"]')[0]?.trigger('click');
    const opciones = wrapper.findAll('[role="option"]');

    expect(etiquetasDeOpciones(wrapper)).toEqual(['2026', '2025']);
    expect(opciones[0]?.find('.base-badge-estado').text()).toBe('En planificación');
    expect(opciones[1]?.find('.base-badge-estado').text()).toBe('Cerrado');
  });

  it('el año elegido se muestra solo con el número en el selector cerrado', async () => {
    const { wrapper } = await montar();

    await elegir(wrapper, 0, '2026');

    expect(wrapper.findAll('[role="combobox"]')[0]?.text()).toBe('2026');
  });

  it('las opciones de sección muestran el estado de su horario como pastilla', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');

    await wrapper.findAll('[role="combobox"]')[2]?.trigger('click');
    const insignias = wrapper
      .findAll('[role="option"]')
      .map((o) =>
        o.find('.base-badge-estado').exists() ? o.find('.base-badge-estado').text() : '',
      );

    expect(insignias).toEqual(['', 'Sin horario', 'Borrador', 'Aprobado']);
  });

  it('el selector de sección ofrece las secciones del año y grado elegidos', async () => {
    const { wrapper } = await montar();

    await elegir(wrapper, 0, '2026');
    await wrapper.findAll('[role="combobox"]')[2]?.trigger('click');

    expect(etiquetasDeOpciones(wrapper)).toEqual([
      'Todas las secciones',
      '1.° de Secundaria · Sección A',
      '1.° de Secundaria · Sección B',
      '1.° de Secundaria · Sección C',
    ]);
  });

  it('con un grado elegido las secciones se nombran sin repetir el grado', async () => {
    const { wrapper } = await montar();

    await elegir(wrapper, 0, '2026');
    await elegir(wrapper, 1, '1.° de Secundaria');
    await wrapper.findAll('[role="combobox"]')[2]?.trigger('click');

    expect(etiquetasDeOpciones(wrapper)).toContain('Sección A');
    expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a1', 'g1');
  });

  it('el selector de sección muestra una carga y se bloquea mientras se piden sus opciones', async () => {
    const { wrapper } = await montar();
    let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
    vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );

    await wrapper.findAll('[role="combobox"]')[0]?.trigger('click');
    await wrapper
      .findAll('[role="option"]')
      .find((o) => o.text().startsWith('2026'))
      ?.trigger('click');
    await flushPromises();

    const seccion = wrapper.findAll('[role="combobox"]')[2];
    expect(seccion?.attributes('aria-busy')).toBe('true');
    expect(seccion?.attributes('disabled')).toBeDefined();

    responder([fila('s1', 'A', null)]);
    await flushPromises();

    const listo = wrapper.findAll('[role="combobox"]')[2];
    expect(listo?.attributes('aria-busy')).toBeUndefined();
    expect(listo?.attributes('disabled')).toBeUndefined();
  });

  it('el selector de sección está deshabilitado mientras no haya año', async () => {
    const { wrapper } = await montar();

    expect(wrapper.findAll('[role="combobox"]')[2]?.attributes('disabled')).toBeDefined();
  });

  it('buscar con una sección elegida lista solo esa', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');

    await elegir(wrapper, 2, '1.° de Secundaria · Sección B');
    await buscar(wrapper);

    const filas = wrapper.findAll('tbody tr');
    expect(filas).toHaveLength(1);
    expect(filas[0]?.text()).toContain('Sección B');
  });

  it('el Administrador ve acciones de armado según el estado de cada horario', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    const acciones = wrapper.findAll('tbody button').map((b) => b.text());

    expect(acciones).toEqual(['Armar horario', 'Continuar armado', 'Ver horario']);
  });

  it('el Director solo puede ver los horarios', async () => {
    const { wrapper } = await montar(['Director']);
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    const acciones = wrapper.findAll('tbody button').map((b) => b.text());

    expect(acciones).toEqual(['Ver', 'Ver horario', 'Ver horario']);
  });

  it('abre el horario de la sección elegida', async () => {
    const { wrapper, router } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    await wrapper.findAll('tbody button')[1]?.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('admin-horario-seccion');
    expect(router.currentRoute.value.params.seccionId).toBe('s2');
  });

  it('al volver desde un horario con el año en la ruta, busca solo', async () => {
    const { wrapper } = await montar(['Administrador'], { anio: 'a1' });

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1', undefined);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
  });

  /** Desmonta la pantalla y la vuelve a montar con el mismo store, como al salir y volver. */
  async function volver(anterior: Awaited<ReturnType<typeof montar>>): Promise<VueWrapper> {
    anterior.wrapper.unmount();
    montados.pop();
    const wrapper = mount(SeccionesHorarioView, {
      global: { plugins: [anterior.wrapper.vm.$pinia, anterior.router] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await flushPromises();
    return wrapper;
  }

  it('al volver a la pantalla conserva los filtros y los resultados', async () => {
    const primera = await montar();
    await elegir(primera.wrapper, 0, '2026');
    await buscar(primera.wrapper);

    const wrapper = await volver(primera);

    expect(wrapper.findAll('[role="combobox"]')[0]?.text()).toContain('2026');
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
  });

  it('al volver sin haber abierto un horario no consulta nada ni muestra cargador', async () => {
    const primera = await montar();
    await elegir(primera.wrapper, 0, '2026');
    await buscar(primera.wrapper);
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockClear();
    vi.mocked(estructuraEscolarService.listarGradosVigentes).mockClear();

    const wrapper = await volver(primera);

    expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    expect(estructuraEscolarService.listarAniosEscolares).not.toHaveBeenCalled();
    expect(estructuraEscolarService.listarGradosVigentes).not.toHaveBeenCalled();
    expect(wrapper.find('.secciones__cargando').exists()).toBe(false);
  });

  it('al volver desde un horario actualiza los estados sin tapar la tabla con un cargador', async () => {
    vi.mocked(armadoHorariosService.obtener).mockResolvedValue({
      seccion: { id: 's2' },
    } as Awaited<ReturnType<typeof armadoHorariosService.obtener>>);
    const primera = await montar();
    await elegir(primera.wrapper, 0, '2026');
    await buscar(primera.wrapper);
    await useArmadoHorarioStore().abrirHorario('s2');
    let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
    vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );

    const wrapper = await volver(primera);

    expect(wrapper.find('.secciones__cargando').exists()).toBe(false);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
    responder([fila('s1', 'A', 'BORRADOR')]);
    await flushPromises();
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.find('tbody').text()).toContain('Borrador');
    expect(wrapper.find('.secciones__cargando').exists()).toBe(false);
  });

  it('si la actualización al volver falla, la tabla sigue como estaba y no muestra error', async () => {
    vi.mocked(armadoHorariosService.obtener).mockResolvedValue({
      seccion: { id: 's2' },
    } as Awaited<ReturnType<typeof armadoHorariosService.obtener>>);
    const primera = await montar();
    await elegir(primera.wrapper, 0, '2026');
    await buscar(primera.wrapper);
    await useArmadoHorarioStore().abrirHorario('s2');
    vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('sin red'));

    const wrapper = await volver(primera);

    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('cambiar el filtro de sección no hace desaparecer las filas mostradas', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);

    await elegir(wrapper, 2, '1.° de Secundaria · Sección B');

    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
  });

  it('con muchas secciones las muestra de a 10 y se puede pasar de página', async () => {
    vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue(
      Array.from({ length: 25 }, (_, i) => fila(`s${i + 1}`, `S${i + 1}`, null)),
    );
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    expect(wrapper.find('.base-paginacion__resumen').text()).toBe(
      'Mostrando 1 – 10 de 25 secciones',
    );

    await wrapper.find('[aria-label="Página 3"]').trigger('click');

    const filas = wrapper.findAll('tbody tr');
    expect(filas).toHaveLength(5);
    expect(filas[0]?.text()).toContain('Sección S21');
  });

  it('una búsqueda nueva vuelve a la primera página', async () => {
    vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue(
      Array.from({ length: 25 }, (_, i) => fila(`s${i + 1}`, `S${i + 1}`, null)),
    );
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);
    await wrapper.find('[aria-label="Página 2"]').trigger('click');

    await buscar(wrapper);

    expect(wrapper.find('tbody tr').text()).toContain('Sección S1');
    expect(wrapper.find('.base-paginacion [aria-current="page"]').text()).toBe('1');
  });

  it('con pocas secciones no muestra los botones de página', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    expect(wrapper.find('.base-paginacion nav').exists()).toBe(false);
    expect(wrapper.find('.base-paginacion__resumen').text()).toBe('Mostrando 1 – 3 de 3 secciones');
  });

  it('las filas solo cambian al pulsar Buscar de nuevo', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);
    await elegir(wrapper, 2, '1.° de Secundaria · Sección B');

    await buscar(wrapper);

    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.find('tbody').text()).toContain('Sección B');
  });

  it('cambiar el año o el grado tampoco oculta las filas mostradas', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    await elegir(wrapper, 1, '2.° de Secundaria');

    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
  });

  it('muestra una carga en el área de resultados mientras busca', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    let responder: (filas: ReturnType<typeof fila>[]) => void = () => undefined;
    vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    const carga = wrapper.find('[role="status"]');
    expect(carga.exists()).toBe(true);
    expect(carga.text()).toContain('Buscando secciones');
    expect(wrapper.text()).not.toContain('No se ha seleccionado ningún horario');
    expect(wrapper.find('table').exists()).toBe(false);

    responder([fila('s1', 'A', null)]);
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
  });

  it('la carga de las filas ya mostradas aparece también al buscar de nuevo', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);
    vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(new Promise(() => undefined));

    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('la columna del botón se titula Acciones', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await buscar(wrapper);

    const titulos = wrapper.findAll('thead th').map((th) => th.text());

    expect(titulos).toEqual(['Sección', 'Aforo', 'Horario', 'Acciones']);
  });

  it('los selectores de grado y sección empiezan con "-- Seleccionar --"', async () => {
    const { wrapper } = await montar();

    const combos = wrapper.findAll('[role="combobox"]');

    expect(combos[1]?.text()).toBe('-- Seleccionar --');
    expect(combos[2]?.text()).toBe('-- Seleccionar --');
  });

  it('al elegir "Todos los grados" el selector lo muestra rellenado', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');

    await elegir(wrapper, 1, 'Todos los grados');

    expect(wrapper.findAll('[role="combobox"]')[1]?.text()).toBe('Todos los grados');
    expect(armadoHorariosService.listarSecciones).toHaveBeenLastCalledWith('a1', undefined);
  });

  it('al elegir "Todas las secciones" el selector lo muestra rellenado', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');

    await elegir(wrapper, 2, 'Todas las secciones');

    expect(wrapper.findAll('[role="combobox"]')[2]?.text()).toBe('Todas las secciones');
  });

  it('volver a elegir una sección concreta deja de mostrar "Todas"', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await elegir(wrapper, 2, 'Todas las secciones');

    await elegir(wrapper, 2, '1.° de Secundaria · Sección B');

    expect(wrapper.findAll('[role="combobox"]')[2]?.text()).toBe('1.° de Secundaria · Sección B');
  });

  it('cambiar el grado reinicia el selector de sección a "-- Seleccionar --"', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    await elegir(wrapper, 2, 'Todas las secciones');

    await elegir(wrapper, 1, '2.° de Secundaria');

    expect(wrapper.findAll('[role="combobox"]')[2]?.text()).toBe('-- Seleccionar --');
  });

  it('avisa cuando no hay secciones para los filtros', async () => {
    vi.mocked(armadoHorariosService.listarSecciones).mockResolvedValue([]);
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');

    await buscar(wrapper);

    expect(wrapper.text()).toContain('No hay secciones para los filtros elegidos.');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('muestra el error cuando no se puede cargar', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockRejectedValue(new Error('x'));

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
  });

  it('muestra el error cuando falla la búsqueda', async () => {
    const { wrapper } = await montar();
    await elegir(wrapper, 0, '2026');
    vi.mocked(armadoHorariosService.listarSecciones).mockRejectedValue(new Error('x'));

    await buscar(wrapper);

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('table').exists()).toBe(false);
  });
});
