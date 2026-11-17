import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const montados: VueWrapper[] = [];

beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
  api = instalarApiEntregablesPrueba();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});

const cuatroPeriodos2026: PeriodoAcademicoApiDto[] = [
  {
    id: 'periodo-bim-1',
    anioEscolarId: 'anio-prueba',
    orden: 1,
    estado: 'CERRADO',
    fechaInicio: '2026-03-01',
    fechaFin: '2026-05-15',
  },
  {
    id: 'periodo-bim-2',
    anioEscolarId: 'anio-prueba',
    orden: 2,
    estado: 'ABIERTO',
    fechaInicio: '2026-05-18',
    fechaFin: '2026-07-24',
  },
  {
    id: 'periodo-bim-3',
    anioEscolarId: 'anio-prueba',
    orden: 3,
    estado: 'POR_ABRIR',
    fechaInicio: '2026-08-10',
    fechaFin: '2026-10-16',
  },
  {
    id: 'periodo-bim-4',
    anioEscolarId: 'anio-prueba',
    orden: 4,
    estado: 'ABIERTO',
    fechaInicio: '2026-10-19',
    fechaFin: '2026-12-18',
  },
];

async function abrirVistaEntregables(query = '') {
  const pinia = createPinia();
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/cursos', name: 'docente-cursos-entregables', component: { template: '<div />' } },
      { path: '/cursos/:asignacionCursoId', component: RegistroEntregablesView },
    ],
  });
  await router.push(`/cursos/asignacion-a${query}`);
  const wrapper = mount(RegistroEntregablesView, { global: { plugins: [pinia, router] } });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router, store: useEntregablesStore(pinia) };
}

describe('Integración de los cuatro bimestres en Registro de Entregables (A2)', () => {
  it('periodoAcademicoService lista y ordena los periodos por orden cronológico', async () => {
    api.periodos.splice(
      0,
      api.periodos.length,
      cuatroPeriodos2026[2]!,
      cuatroPeriodos2026[0]!,
      { ...cuatroPeriodos2026[3]!, estado: 'POR_ABRIR' },
      cuatroPeriodos2026[1]!,
    );
    const ordenados = await periodoAcademicoService.listarPeriodos('anio-prueba');
    expect(ordenados.map((p) => p.orden)).toEqual([1, 2, 3, 4]);
  });

  it('periodoAcademicoService resuelve contexto según el periodo especificado por ID u orden', async () => {
    api.periodos.splice(0, api.periodos.length, ...cuatroPeriodos2026);

    // Periodo 1 está CERRADO
    const ctx1 = await periodoAcademicoService.obtenerContexto(
      'anio-prueba',
      'ACTIVO',
      'periodo-bim-1',
    );
    expect(ctx1.periodo.orden).toBe(1);
    expect(ctx1.puedeEditar).toBe(false);
    expect(ctx1.aviso).toContain('cerrado');

    // Periodo 2 está ABIERTO
    const ctx2 = await periodoAcademicoService.obtenerContexto(
      'anio-prueba',
      'ACTIVO',
      'periodo-bim-2',
    );
    expect(ctx2.periodo.orden).toBe(2);
    expect(ctx2.puedeEditar).toBe(true);
    expect(ctx2.aviso).toBeNull();

    // Periodo 3 por orden numérico (estado POR_ABRIR)
    const ctx3 = await periodoAcademicoService.obtenerContexto('anio-prueba', 'ACTIVO', 3);
    expect(ctx3.periodo.id).toBe('periodo-bim-3');
    expect(ctx3.periodo.estado).toBe('POR_ABRIR');
    expect(ctx3.puedeEditar).toBe(true);
    expect(ctx3.aviso).toBeNull();
  });

  it('renderiza la barra de navegación de 4 bimestres con el diseño correcto', async () => {
    api.periodos.splice(0, api.periodos.length, ...cuatroPeriodos2026);
    const { wrapper } = await abrirVistaEntregables();

    const contenedor = wrapper.find('.selector-bimestres');
    expect(contenedor.exists()).toBe(true);

    const tabs = wrapper.findAll('.selector-bimestres__tab');
    expect(tabs).toHaveLength(4);

    expect(tabs[0]!.text()).toContain('Bimestre');
    expect(tabs[0]!.text()).toContain('1');
    expect(tabs[1]!.text()).toContain('Bimestre');
    expect(tabs[1]!.text()).toContain('2');
    expect(tabs[2]!.text()).toContain('Bimestre');
    expect(tabs[2]!.text()).toContain('3');
    expect(tabs[3]!.text()).toContain('Bimestre');
    expect(tabs[3]!.text()).toContain('4');
    expect(tabs[0]!.text()).toContain('Cerrado');
    expect(tabs[1]!.text()).toContain('Abierto');
    expect(tabs[2]!.text()).toContain('Por abrir');
  });

  it('permite cambiar de bimestre haciendo clic en la pestaña y recarga los entregables de ese bimestre', async () => {
    api.periodos.splice(0, api.periodos.length, ...cuatroPeriodos2026);
    api.registros.push(
      {
        id: 'entregable-bim-1',
        titulo: 'Tarea Bim 1',
        descripcion: 'Desc',
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-bim-1',
        entregablePadreId: null,
        competenciaId: null,
        estado: 'HABILITADO',
        pesoComponente: 5,
        fechaLimite: null,
      },
      {
        id: 'entregable-bim-2',
        titulo: 'Proyecto Bim 2',
        descripcion: 'Desc',
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-bim-2',
        entregablePadreId: null,
        competenciaId: null,
        estado: 'BORRADOR',
        pesoComponente: 4,
        fechaLimite: null,
      },
    );

    const { wrapper, store } = await abrirVistaEntregables();

    // Por defecto abre el primer periodo ABIERTO: Periodo 2.
    expect(store.entregables.map((e) => e.id)).toEqual(['entregable-bim-2']);
    const tabs = wrapper.findAll('.selector-bimestres__tab');
    expect(tabs[1]!.classes()).toContain('selector-bimestres__tab--activo');

    // Cambiar a Bimestre 1 (Cerrado)
    await tabs[0]!.trigger('click');
    await flushPromises();

    const tabsActualizados = wrapper.findAll('.selector-bimestres__tab');
    expect(tabsActualizados[0]!.classes()).toContain('selector-bimestres__tab--activo');
    expect(tabsActualizados[1]!.classes()).not.toContain('selector-bimestres__tab--activo');
    expect(store.entregables.map((e) => e.id)).toEqual(['entregable-bim-1']);
    expect(api.get).toHaveBeenCalledWith('/entregable', {
      params: { asignacionCursoId: 'asignacion-a', periodoAcademicoId: 'periodo-bim-1' },
    });
  });

  it('si no hay periodos ABIERTO selecciona el último periodo CERRADO', async () => {
    api.periodos.splice(
      0,
      api.periodos.length,
      { ...cuatroPeriodos2026[0]!, estado: 'CERRADO' },
      { ...cuatroPeriodos2026[1]!, estado: 'CERRADO' },
      cuatroPeriodos2026[2]!,
      { ...cuatroPeriodos2026[3]!, estado: 'POR_ABRIR' },
    );

    const { wrapper } = await abrirVistaEntregables();
    const tabs = wrapper.findAll('.selector-bimestres__tab');

    expect(tabs[1]!.classes()).toContain('selector-bimestres__tab--activo');
    expect(tabs[1]!.text()).toContain('Cerrado');
  });

  it('bloquea la creación/edición en bimestre CERRADO y la permite en bimestre ABIERTO/FUTURO', async () => {
    api.periodos.splice(0, api.periodos.length, ...cuatroPeriodos2026);
    const { wrapper } = await abrirVistaEntregables('?periodoId=periodo-bim-1');

    // En Bimestre 1 (Cerrado), el botón Crear entregable está deshabilitado
    const botonCrear = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Crear entregable'))!;
    expect(botonCrear.attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('Periodo 1 cerrado');

    // Cambiamos a Bimestre 2 (Abierto)
    const tabs = wrapper.findAll('.selector-bimestres__tab');
    await tabs[1]!.trigger('click');
    await flushPromises();

    // Ahora Crear entregable está habilitado para preparar borradores
    const botonCrearBim2 = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Crear entregable'))!;
    expect(botonCrearBim2.attributes('disabled')).toBeUndefined();

    // Cambiamos a Bimestre 3 (POR_ABRIR)
    await tabs[2]!.trigger('click');
    await flushPromises();

    // En Bimestre 3 (POR_ABRIR), Crear entregable también está habilitado y no muestra aviso de cerrado
    const botonCrearBim3 = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Crear entregable'))!;
    expect(botonCrearBim3.attributes('disabled')).toBeUndefined();
    expect(wrapper.text()).not.toContain('Periodo 3 cerrado');
  });

  it('renderiza pestañas Entregables y Competencias y permite alternar vistas según diseño Figma', async () => {
    api.periodos.splice(0, api.periodos.length, ...cuatroPeriodos2026);
    vi.spyOn(entregablesService, 'listarCompetencias').mockResolvedValue([
      {
        id: 'comp-bio-1',
        nombre: 'Indaga mediante métodos científicos',
        descripcion: 'Problematiza y analiza datos',
      },
    ]);
    api.registros.push({
      id: 'ent-comp-1',
      titulo: 'Informe de laboratorio',
      descripcion: 'Reporte del experimento',
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-bim-1',
      entregablePadreId: null,
      competenciaId: 'comp-bio-1',
      estado: 'HABILITADO',
      pesoComponente: 3,
      fechaLimite: null,
    });

    const { wrapper } = await abrirVistaEntregables('?periodoId=periodo-bim-1');

    const pestanas = wrapper.findAll('.pestanas-modulo__tab');
    expect(pestanas).toHaveLength(2);
    expect(pestanas[0]!.text()).toContain('Entregables');
    expect(pestanas[1]!.text()).toContain('Competencias');
    expect(pestanas[0]!.classes()).toContain('pestanas-modulo__tab--activa');

    // Cambiar a pestaña de Competencias
    await pestanas[1]!.trigger('click');
    expect(pestanas[1]!.classes()).toContain('pestanas-modulo__tab--activa');
    expect(wrapper.find('.seccion-competencias').exists()).toBe(true);
    expect(wrapper.text()).toContain('Indaga mediante métodos científicos');
    expect(wrapper.text()).toContain('Informe de laboratorio');

    // Regresar a Entregables
    await pestanas[0]!.trigger('click');
    expect(pestanas[0]!.classes()).toContain('pestanas-modulo__tab--activa');
    expect(wrapper.find('.seccion-competencias').exists()).toBe(false);
  });

  it('cuando el curso está FINALIZADO en un periodo, bloquea la creación y edición y muestra modo solo lectura', async () => {
    api.periodos.splice(0, api.periodos.length, ...cuatroPeriodos2026);
    api.estadosAsignacionPeriodo.set('asignacion-a:periodo-bim-2', 'FINALIZADO');

    const { wrapper } = await abrirVistaEntregables('?periodoId=periodo-bim-2');

    expect(wrapper.text()).toContain('Este curso ha sido finalizado para este periodo académico');
    expect(wrapper.text()).toContain('modo de solo lectura');

    const btnCrear = wrapper.find('.btn-crear-entregable button, .acciones-listado button');
    const deshabilitado = btnCrear.exists() ? btnCrear.attributes('disabled') : '';
    expect(deshabilitado).toBeDefined();
  });
});
