import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import ArmadoHorarioView from '@/modules/horarios/views/ArmadoHorarioView.vue';
import type { VistaHorario } from '@/modules/horarios/types/Horario';
import { configurarPermisos } from '@/shared/composables/usePermisos';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import { vistaDePrueba } from './horarioDePrueba';

vi.mock('@/modules/horarios/services/armadoHorariosService');

const confirmarMock = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmarMock }));

const montados: VueWrapper[] = [];

async function montar(vista: VistaHorario, roles: string[] = ['Administrador']) {
  configurarPermisos({ obtenerRoles: () => roles });
  vi.mocked(armadoHorariosService.obtener).mockResolvedValue(vista);

  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/admin/horarios', name: 'admin-horarios', component: { template: '<div />' } },
      {
        path: '/admin/horarios/:seccionId',
        name: 'admin-horario-seccion',
        component: ArmadoHorarioView,
      },
    ],
  });
  await router.push({ name: 'admin-horario-seccion', params: { seccionId: 'sec1' } });

  const wrapper = mount(ArmadoHorarioView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

function boton(wrapper: VueWrapper, texto: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(texto));
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('ArmadoHorarioView', () => {
  it('muestra la sección, el estado del horario y el avance de los cursos', async () => {
    const vista = await montar(vistaDePrueba());

    expect(vista.find('h1').text()).toBe('1.° de Secundaria · Sección A');
    expect(vista.text()).toContain('Borrador');
    expect(vista.text()).toContain('Faltan 2 h');
    expect(vista.text()).toContain('Sin horas definidas');
  });

  it('la ruta de navegación es Inicio > Horarios > la sección, con Horarios como enlace', async () => {
    const vista = await montar(vistaDePrueba());

    const migas = vista.findAll('.page-header__miga');

    expect(migas.map((m) => m.text())).toEqual([
      'Inicio',
      'Horarios',
      '1.° de Secundaria · Sección A',
    ]);
    expect(migas[1]?.find('a').attributes('href')).toBe('/admin/horarios');
    expect(vista.find('[aria-current="page"]').text()).toBe('1.° de Secundaria · Sección A');
  });

  it('si la sección no tiene horario ofrece crearlo y lo crea en borrador', async () => {
    vi.mocked(armadoHorariosService.crear).mockResolvedValue(vistaDePrueba());
    const vista = await montar(vistaDePrueba({ existe: false, estado: null, matriz: null }));

    expect(vista.text()).toContain('Esta sección aún no tiene un horario.');
    await boton(vista, 'Crear horario')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.crear).toHaveBeenCalledWith('sec1');
    expect(vista.find('.grilla').exists()).toBe(true);
    expect(useNotificacionesStore().cola[0]?.mensaje).toBe('Horario creado en borrador.');
  });

  it('el Administrador no puede aprobar mientras el horario esté incompleto', async () => {
    const vista = await montar(vistaDePrueba({ completo: false }));

    expect(boton(vista, 'Aprobar horario')?.attributes('disabled')).toBeDefined();
    expect(vista.text()).toContain('cada curso debe tener exactamente sus horas semanales');
  });

  it('aprueba el horario completo tras confirmar', async () => {
    confirmarMock.mockResolvedValue(true);
    vi.mocked(armadoHorariosService.aprobar).mockResolvedValue(
      vistaDePrueba({ estado: 'PUBLICADO', completo: true }),
    );
    const vista = await montar(vistaDePrueba({ completo: true }));

    await boton(vista, 'Aprobar horario')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.aprobar).toHaveBeenCalledWith('sec1');
    expect(vista.text()).toContain('Aprobado');
    expect(boton(vista, 'Aprobar horario')).toBeUndefined();
  });

  it('no aprueba si se cancela la confirmación', async () => {
    confirmarMock.mockResolvedValue(false);
    const vista = await montar(vistaDePrueba({ completo: true }));

    await boton(vista, 'Aprobar horario')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.aprobar).not.toHaveBeenCalled();
  });

  it('un horario aprobado se puede reabrir y no se puede editar', async () => {
    confirmarMock.mockResolvedValue(true);
    vi.mocked(armadoHorariosService.reabrir).mockResolvedValue(vistaDePrueba());
    const vista = await montar(vistaDePrueba({ estado: 'PUBLICADO', completo: true }));

    expect(vista.findAll('button.grilla__libre')).toHaveLength(0);
    expect(vista.text()).toContain('Reábralo para volver a editarlo');

    await boton(vista, 'Reabrir')?.trigger('click');
    await flushPromises();

    expect(armadoHorariosService.reabrir).toHaveBeenCalledWith('sec1');
    expect(vista.findAll('button.grilla__libre').length).toBeGreaterThan(0);
  });

  it('el Director ve la matriz sin poder editarla ni aprobarla', async () => {
    const vista = await montar(vistaDePrueba({ completo: true }), ['Director']);

    expect(vista.find('.grilla').exists()).toBe(true);
    expect(vista.findAll('button.grilla__libre')).toHaveLength(0);
    expect(boton(vista, 'Aprobar horario')).toBeUndefined();
    expect(boton(vista, 'Reabrir')).toBeUndefined();
    expect(vista.text()).toContain('Solo el Administrador puede editar el horario.');
  });

  it('en un año cerrado el horario es de solo lectura aunque esté en borrador', async () => {
    const base = vistaDePrueba();
    const vista = await montar(
      vistaDePrueba({ seccion: { ...base.seccion, estadoAnio: 'CERRADO' } }),
    );

    expect(vista.text()).toContain('El año escolar está cerrado');
    expect(vista.findAll('button.grilla__libre')).toHaveLength(0);
    expect(boton(vista, 'Aprobar horario')).toBeUndefined();
  });

  it('abre el panel lateral al elegir una franja libre y lo cierra con su botón', async () => {
    vi.mocked(armadoHorariosService.consultarDisponibilidad).mockResolvedValue({
      docenteFijoId: null,
      crucesSeccion: [],
      docentes: [],
    });
    const vista = await montar(vistaDePrueba());
    const dialogo = () => document.body.querySelector('[role="dialog"]');

    await vista.find('button.grilla__libre').trigger('click');
    expect(dialogo()).not.toBeNull();
    expect(dialogo()?.querySelector('h2')?.textContent).toBe('Nueva asignación de bloque');

    document.body.querySelector<HTMLButtonElement>('button[aria-label="Cerrar panel"]')?.click();
    await flushPromises();
    expect(dialogo()).toBeNull();
  });

  it('muestra una carga en la pantalla mientras trae el horario', async () => {
    configurarPermisos({ obtenerRoles: () => ['Administrador'] });
    let responder: (vista: VistaHorario) => void = () => undefined;
    vi.mocked(armadoHorariosService.obtener).mockReturnValue(
      new Promise((resolver) => {
        responder = resolver;
      }),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'inicio', component: { template: '<div />' } },
        { path: '/admin/horarios', name: 'admin-horarios', component: { template: '<div />' } },
        {
          path: '/admin/horarios/:seccionId',
          name: 'admin-horario-seccion',
          component: ArmadoHorarioView,
        },
      ],
    });
    await router.push({ name: 'admin-horario-seccion', params: { seccionId: 'sec1' } });
    const wrapper = mount(ArmadoHorarioView, { global: { plugins: [pinia, router] } });
    montados.push(wrapper);
    await flushPromises();

    const carga = wrapper.find('[role="status"]');
    expect(carga.exists()).toBe(true);
    expect(carga.text()).toContain('Cargando horario');
    expect(wrapper.find('.grilla').exists()).toBe(false);

    responder(vistaDePrueba());
    await flushPromises();

    expect(wrapper.find('[role="status"].armado__cargando').exists()).toBe(false);
    expect(wrapper.find('.grilla').exists()).toBe(true);
  });

  it('muestra el error del servidor cuando falla una acción', async () => {
    confirmarMock.mockResolvedValue(true);
    vi.mocked(armadoHorariosService.aprobar).mockRejectedValue(new Error('x'));
    const vista = await montar(vistaDePrueba({ completo: true }));

    await boton(vista, 'Aprobar horario')?.trigger('click');
    await flushPromises();

    expect(vista.find('[role="alert"]').exists()).toBe(true);
  });
});
