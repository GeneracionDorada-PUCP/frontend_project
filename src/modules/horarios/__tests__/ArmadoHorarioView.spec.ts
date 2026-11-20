import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import ArmadoHorarioView from '@/modules/horarios/views/ArmadoHorarioView.vue';
import type { VistaHorario } from '@/modules/horarios/types/Horario';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

import { vistaDePrueba } from './horarioDePrueba';

vi.mock('@/modules/horarios/services/armadoHorariosService');

const confirmarMock = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmarMock }));

const montados: VueWrapper[] = [];

async function montar(vista: VistaHorario) {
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

  describe('advertencias del servidor', () => {
    const DOCENTE_NO_DISPONIBLE = {
      codigo: 'DOCENTE_NO_DISPONIBLE' as const,
      mensaje: 'Rosa Quispe ya no se encuentra disponible; cambie el docente de Matemática',
    };

    it('sin advertencias no muestra el recuadro', async () => {
      const vista = await montar(vistaDePrueba());

      expect(vista.text()).not.toContain('ya no se encuentra disponible');
      expect(vista.find('[data-testid="advertencias-horario"]').exists()).toBe(false);
    });

    it('un docente no disponible en un horario en borrador se avisa y se pide cambiarlo', async () => {
      const vista = await montar(vistaDePrueba({ advertencias: [DOCENTE_NO_DISPONIBLE] }));

      const recuadro = vista.get('[data-testid="advertencias-horario"]');
      expect(recuadro.text()).toContain(DOCENTE_NO_DISPONIBLE.mensaje);
      expect(recuadro.text()).toContain('Cambie el docente de ese curso para poder aprobar');
    });

    it('en un horario aprobado la guía es reabrirlo, cambiar el docente y aprobarlo de nuevo', async () => {
      const vista = await montar(
        vistaDePrueba({
          estado: 'PUBLICADO',
          completo: true,
          advertencias: [DOCENTE_NO_DISPONIBLE],
        }),
      );

      expect(vista.get('[data-testid="advertencias-horario"]').text()).toContain(
        'Reabra el horario, cambie el docente y vuelva a aprobarlo.',
      );
    });

    it('lista cada advertencia; las que no son de docente no llevan la guía del docente', async () => {
      const vista = await montar(
        vistaDePrueba({
          advertencias: [
            { codigo: 'HORAS_MODIFICADAS', mensaje: 'Matemática requiere 5 h por semana' },
          ],
        }),
      );

      const recuadro = vista.get('[data-testid="advertencias-horario"]');
      expect(recuadro.findAll('.armado__advertencia')).toHaveLength(1);
      expect(recuadro.text()).toContain('Matemática requiere 5 h por semana');
      expect(recuadro.text()).not.toContain('cambie el docente');
      expect(recuadro.text()).not.toContain('Cambie el docente');
    });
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

describe('ArmadoHorarioView: aula de las clases', () => {
  const AULA = { id: 'base', nombre: 'Aula 101', capacidad: 35 };

  function conAulaBase(aulaBase: typeof AULA | null) {
    const base = vistaDePrueba();
    return vistaDePrueba({ seccion: { ...base.seccion, aulaBase } });
  }

  it('avisa que la sección no tiene aula base y lista las clases sin aula', async () => {
    const vista = await montar(conAulaBase(null));

    const aviso = vista.find('[data-testid="clases-sin-aula"]');

    expect(aviso.exists()).toBe(true);
    expect(aviso.text()).toContain('no tiene aula base');
    expect(aviso.text()).toContain('Matemática · Lunes 08:00 – 09:30');
  });

  it('con aula base y sus clases ya con aula no muestra el aviso', async () => {
    const base = conAulaBase(AULA);
    const filas = (base.matriz?.filas ?? []).map((fila) =>
      fila.tipo === 'FRANJA' && fila.celdas.LUNES.tipo === 'INICIO'
        ? {
            ...fila,
            celdas: {
              ...fila.celdas,
              LUNES: {
                ...fila.celdas.LUNES,
                espacio: { id: 'base', nombre: 'Aula 101', origen: 'AULA_BASE' as const },
              },
            },
          }
        : fila,
    );
    const vista = await montar({ ...base, matriz: { filas } });

    expect(vista.find('[data-testid="clases-sin-aula"]').exists()).toBe(false);
  });

  it('en un horario aprobado no muestra el aviso', async () => {
    const vista = await montar({ ...conAulaBase(null), estado: 'PUBLICADO' });

    expect(vista.find('[data-testid="clases-sin-aula"]').exists()).toBe(false);
  });
});

describe('ArmadoHorarioView: aula base en la cabecera', () => {
  const AULA = { id: 'base', nombre: 'Aula 101', capacidad: 35 };
  const conAulaBase = (aulaBase: typeof AULA | null) => {
    const base = vistaDePrueba();
    return vistaDePrueba({ seccion: { ...base.seccion, aulaBase } });
  };

  it('muestra el aula base de la sección junto al título', async () => {
    const vista = await montar(conAulaBase(AULA));

    expect(vista.find('[data-testid="aula-base"]').text()).toBe('Aula base: Aula 101');
  });

  it('sin aula base lo señala y dice a quién pedirla', async () => {
    const vista = await montar(conAulaBase(null));

    expect(vista.find('[data-testid="aula-base"]').text()).toBe(
      'Sin aula base · pídala al Director',
    );
  });

  it('también se ve cuando la sección todavía no tiene horario', async () => {
    const vista = await montar({ ...conAulaBase(AULA), existe: false, estado: null, matriz: null });

    expect(vista.find('[data-testid="aula-base"]').text()).toBe('Aula base: Aula 101');
  });

  it('se ve también con el horario aprobado', async () => {
    const vista = await montar({ ...conAulaBase(AULA), estado: 'PUBLICADO' });

    expect(vista.find('[data-testid="aula-base"]').exists()).toBe(true);
  });
});
