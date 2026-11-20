import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import type { AnioEscolar } from '@/modules/estructura-escolar/types/EstructuraEscolar';
import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import ConfiguracionHorarioView from '@/modules/horarios/views/ConfiguracionHorarioView.vue';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';
import { errorApi, jornadaDePrueba } from './jornadaDePrueba';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/configuracionHorarioService');

const ANIO_2027: AnioEscolar = {
  id: 'a27',
  anio: 2027,
  activo: 'POR_ABRIR',
  fechaInicio: '2027-03-15T00:00:00.000Z',
};
const ANIO_2028: AnioEscolar = {
  id: 'a28',
  anio: 2028,
  activo: 'POR_ABRIR',
  fechaInicio: '2028-03-13T00:00:00.000Z',
};
const ANIO_2026: AnioEscolar = {
  id: 'a26',
  anio: 2026,
  activo: 'ACTIVO',
  fechaInicio: '2026-03-16T00:00:00.000Z',
};
const ANIO_2025: AnioEscolar = {
  id: 'a25',
  anio: 2025,
  activo: 'CERRADO',
  fechaInicio: '2025-03-10T00:00:00.000Z',
};

const montados: VueWrapper[] = [];

async function montar() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/admin/horarios', name: 'admin-horarios', component: { template: '<div />' } },
      {
        path: '/director/administracion',
        name: 'director-administracion',
        component: { template: '<div />' },
      },
      {
        path: '/director/administracion/horarios',
        name: 'director-configuracion-horario',
        component: ConfiguracionHorarioView,
      },
    ],
  });
  await router.push({ name: 'director-configuracion-horario' });

  const wrapper = mount(ConfiguracionHorarioView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router };
}

/** Campo de texto o número cuyo rótulo empieza con `etiqueta`. */
function campo(wrapper: VueWrapper, etiqueta: string) {
  const rotulo = wrapper
    .findAll('label')
    .find((l) => l.text().replace('*', '').trim().startsWith(etiqueta));
  return wrapper.find<HTMLInputElement>(`[id="${rotulo?.attributes('for') ?? ''}"]`);
}

function boton(wrapper: VueWrapper, texto: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(texto));
}

function filasDeVistaPrevia(wrapper: VueWrapper): string[][] {
  return wrapper.findAll('tbody tr').map((fila) => fila.findAll('td').map((celda) => celda.text()));
}

async function elegirAnio(wrapper: VueWrapper, texto: string): Promise<void> {
  await wrapper.find('[role="combobox"]').trigger('click');
  await wrapper
    .findAll('[role="option"]')
    .find((o) => o.text().startsWith(texto))
    ?.trigger('click');
  await flushPromises();
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-20T15:00:00Z'));
  vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([ANIO_2027]);
  vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(jornadaDePrueba());
  vi.mocked(configuracionHorarioService.guardar).mockResolvedValue(jornadaDePrueba());
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  vi.useRealTimers();
});

describe('ConfiguracionHorarioView: carga', () => {
  it('en la ruta del Director permite editar la jornada', async () => {
    const { wrapper } = await montar();

    expect(boton(wrapper, 'Guardar')).toBeDefined();
    expect(boton(wrapper, 'Agregar receso')).toBeDefined();
    expect(configuracionHorarioService.guardar).not.toHaveBeenCalled();
  });

  it('muestra el encabezado y la ruta de navegación', async () => {
    const { wrapper } = await montar();

    expect(wrapper.find('h1').text()).toBe('Configuración de horario');
    expect(wrapper.findAll('.page-header__miga').map((m) => m.text())).toEqual([
      'Inicio',
      'Configuración',
      'Configuración de horario',
    ]);
  });

  it('las migas llevan a Configuración y ya no pasan por el armado de horarios', async () => {
    const { wrapper } = await montar();

    const enlaces = wrapper.findAll('.page-header__enlace').map((a) => a.attributes('href'));

    expect(enlaces).toContain('/director/administracion');
    expect(enlaces).not.toContain('/admin/horarios');
  });

  it('mientras se pide la jornada del año muestra la carga en lugar del formulario', async () => {
    let terminar: (jornada: ReturnType<typeof jornadaDePrueba>) => void = () => undefined;
    vi.mocked(configuracionHorarioService.consultar).mockReturnValue(
      new Promise((resolver) => (terminar = resolver)),
    );

    const { wrapper } = await montar();

    expect(wrapper.find('.base-loader').text()).toContain('Cargando la jornada...');
    expect(wrapper.find('.paneles').exists()).toBe(false);

    terminar(jornadaDePrueba());
    await flushPromises();

    expect(wrapper.find('.base-loader').exists()).toBe(false);
    expect(wrapper.find('.paneles').exists()).toBe(true);
  });

  it('con la jornada cargada no muestra ninguna carga', async () => {
    const { wrapper } = await montar();

    expect(wrapper.find('.base-loader').exists()).toBe(false);
  });

  it('los avisos y el formulario van en un cuerpo aparte: el encabezado ya trae su propio margen', async () => {
    const { wrapper } = await montar();

    const cuerpo = wrapper.find('.configuracion-horario__cuerpo');
    expect(cuerpo.find('.base-alerta').exists()).toBe(true);
    expect(cuerpo.find('.paneles').exists()).toBe(true);
    expect(wrapper.find('.page-header').element.parentElement).toBe(wrapper.find('main').element);
    expect(cuerpo.find('.page-header').exists()).toBe(false);
  });

  it('el selector de año se llama «Año escolar», como en la base de datos, y no lleva asterisco', async () => {
    const { wrapper } = await montar();

    const rotulo = wrapper.findAll('label').find((l) => l.text().startsWith('Año escolar'));
    expect(rotulo).toBeDefined();
    expect(rotulo?.text()).not.toContain('*');
  });

  it('cada año del selector lleva su estado como pastilla, también el que está por abrir', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      ANIO_2027,
      ANIO_2026,
      ANIO_2025,
    ]);

    const { wrapper } = await montar();
    await wrapper.find('[role="combobox"]').trigger('click');

    const estados = wrapper
      .findAll('[role="option"]')
      .map((o) => [
        o.find('.base-select__texto-opcion').text(),
        o.find('.base-badge-estado').text(),
      ]);
    expect(estados).toEqual([
      ['2027', 'Por abrir'],
      ['2026', 'Activo'],
      ['2025', 'Cerrado'],
    ]);
  });

  it('con el año ya elegido, el selector cerrado sigue mostrando su estado', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      ANIO_2027,
      ANIO_2026,
    ]);

    const { wrapper } = await montar();

    const control = wrapper.find('[role="combobox"]');
    expect(control.find('.base-select__texto').text()).toBe('2026');
    expect(control.find('.base-badge-estado').text()).toBe('Activo');
  });

  it('sin años disponibles el selector invita a «Seleccionar año»', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([]);

    const { wrapper } = await montar();

    expect(wrapper.find('[role="combobox"]').text()).toBe('Seleccionar año');
  });

  it('elige el año vigente y pide su jornada', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      ANIO_2027,
      ANIO_2026,
      ANIO_2025,
    ]);

    await montar();

    expect(configuracionHorarioService.consultar).toHaveBeenCalledWith('a26');
  });

  it('sin año vigente elige el primero que no esté cerrado', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      ANIO_2025,
      ANIO_2027,
    ]);

    await montar();

    expect(configuracionHorarioService.consultar).toHaveBeenCalledWith('a27');
  });

  it('muestra los parámetros de la jornada guardada', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(
      jornadaDePrueba({
        horaInicio: '07:30',
        duracionHoraMin: 40,
        cantidadHoras: 6,
        recesos: [{ despuesDeHora: 3, duracionMin: 20 }],
      }),
    );

    const { wrapper } = await montar();

    expect(campo(wrapper, 'Hora de inicio').element.value).toBe('07:30');
    expect(campo(wrapper, 'Duración de la hora').element.value).toBe('40');
    expect(campo(wrapper, 'Cantidad de horas').element.value).toBe('6');
    expect(wrapper.findAll('.receso-fila')).toHaveLength(1);
    expect(campo(wrapper, 'Duración (min)').element.value).toBe('20');
  });

  it('un año sin jornada parte de los valores iniciales y lo avisa sin mostrar error', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(
      errorApi(404, 'JORNADA_NO_CONFIGURADA'),
    );

    const { wrapper } = await montar();

    expect(wrapper.text()).toContain('Aún no hay una jornada definida para 2027');
    expect(wrapper.text()).toContain('Revise los valores iniciales y guarde la configuración');
    expect(campo(wrapper, 'Hora de inicio').element.value).toBe('08:00');
    expect(campo(wrapper, 'Duración de la hora').element.value).toBe('45');
    expect(campo(wrapper, 'Cantidad de horas').element.value).toBe('8');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('si falla la carga de la jornada muestra un mensaje de error', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(errorApi(500));

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').text()).toContain('Ocurrió un problema en el servidor');
  });

  it('si falla la carga de los años muestra un mensaje de error', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockRejectedValue(errorApi(500));

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').text()).toContain('Ocurrió un problema en el servidor');
    expect(configuracionHorarioService.consultar).not.toHaveBeenCalled();
  });

  it('si todos los años están cerrados avisa que no hay uno para configurar', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([ANIO_2025]);

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').text()).toBe(
      'No hay años escolares disponibles para configurar.',
    );
    expect(configuracionHorarioService.consultar).not.toHaveBeenCalled();
  });

  it('al elegir otro año carga su jornada y reemplaza los valores del formulario', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([
      ANIO_2027,
      ANIO_2028,
    ]);
    vi.mocked(configuracionHorarioService.consultar).mockImplementation((id) =>
      Promise.resolve(
        id === 'a28' ? jornadaDePrueba({ anio: 2028, cantidadHoras: 6 }) : jornadaDePrueba(),
      ),
    );
    const { wrapper } = await montar();

    await elegirAnio(wrapper, '2028');

    expect(configuracionHorarioService.consultar).toHaveBeenLastCalledWith('a28');
    expect(campo(wrapper, 'Cantidad de horas').element.value).toBe('6');
  });
});

describe('ConfiguracionHorarioView: modo solo lectura', () => {
  it('si el servidor informa que las clases iniciaron, bloquea los campos y el guardado', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(
      jornadaDePrueba({
        editable: false,
        motivoBloqueo: 'CLASES_INICIADAS',
        fechaInicioClases: '2026-03-16',
      }),
    );

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Las clases de este año iniciaron el 2026-03-16; la jornada ya no se puede modificar.',
    );
    expect(campo(wrapper, 'Duración de la hora').attributes('disabled')).toBeDefined();
    expect(boton(wrapper, 'Agregar receso')?.attributes('disabled')).toBeDefined();
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
  });

  it('si el servidor informa que el año está cerrado, lo avisa y bloquea', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(
      jornadaDePrueba({ editable: false, motivoBloqueo: 'ANIO_CERRADO' }),
    );

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').text()).toBe(
      'El año escolar está cerrado y no se puede modificar.',
    );
    expect(campo(wrapper, 'Cantidad de horas').attributes('disabled')).toBeDefined();
  });

  it('un año sin jornada cuyas clases ya iniciaron se decide por su fecha de inicio', async () => {
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([ANIO_2026]);
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(
      errorApi(404, 'JORNADA_NO_CONFIGURADA'),
    );

    const { wrapper } = await montar();

    expect(wrapper.find('[role="alert"]').text()).toBe(
      'Las clases de este año iniciaron el 2026-03-16; la jornada ya no se puede modificar.',
    );
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
  });

  it('un año sin jornada y con clases por iniciar se puede configurar', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockRejectedValue(
      errorApi(404, 'JORNADA_NO_CONFIGURADA'),
    );

    const { wrapper } = await montar();

    expect(campo(wrapper, 'Duración de la hora').attributes('disabled')).toBeUndefined();
  });

  it('avisa cuántos horarios armados se verán afectados', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(
      jornadaDePrueba({ horariosArmados: 5 }),
    );

    const { wrapper } = await montar();

    expect(wrapper.text()).toContain('Hay 5 horarios armados con esta jornada');
  });
});

describe('ConfiguracionHorarioView: edición', () => {
  it('muestra la vista previa y la hora de fin calculada', async () => {
    const { wrapper } = await montar();

    const filas = filasDeVistaPrevia(wrapper);

    expect(filas).toHaveLength(8);
    expect(filas[0]).toEqual(['1', '08:00', '08:45', 'Hora pedagógica']);
    expect(filas[7]).toEqual(['8', '13:15', '14:00', 'Hora pedagógica']);
    expect(campo(wrapper, 'Hora de fin').element.value).toBe('14:00');
  });

  it('al cambiar la duración recalcula la vista previa y la hora de fin', async () => {
    const { wrapper } = await montar();

    await campo(wrapper, 'Duración de la hora').setValue('50');

    expect(filasDeVistaPrevia(wrapper)[0]).toEqual(['1', '08:00', '08:50', 'Hora pedagógica']);
    expect(campo(wrapper, 'Hora de fin').element.value).toBe('14:40');
  });

  it('Guardar está deshabilitado hasta que algo cambia y vuelve a estarlo si se revierte', async () => {
    const { wrapper } = await montar();
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();

    await campo(wrapper, 'Duración de la hora').setValue('50');
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeUndefined();

    await campo(wrapper, 'Duración de la hora').setValue('45');
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
  });

  it('rechaza una duración mayor que el máximo y deshabilita el guardado', async () => {
    const { wrapper } = await montar();

    await campo(wrapper, 'Duración de la hora').setValue('181');

    expect(wrapper.text()).toContain(
      'La duración de la hora pedagógica no puede superar los 180 minutos.',
    );
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
  });

  it('rechaza más horas que el máximo', async () => {
    const { wrapper } = await montar();

    await campo(wrapper, 'Cantidad de horas').setValue('25');

    expect(wrapper.text()).toContain('La cantidad de horas pedagógicas no puede superar 24.');
  });

  it('una cantidad desmedida no congela la pantalla ni llena la vista previa', async () => {
    const { wrapper } = await montar();

    await campo(wrapper, 'Cantidad de horas').setValue('99999999');

    expect(filasDeVistaPrevia(wrapper).length).toBeLessThanOrEqual(24);
  });

  it('rechaza una jornada que termina después de las 23:59', async () => {
    const { wrapper } = await montar();

    await campo(wrapper, 'Hora de inicio').setValue('22:00');

    expect(wrapper.text()).toContain('La jornada no puede terminar después de las 23:59.');
  });

  it('agrega un receso en la primera hora libre y lo muestra en la vista previa', async () => {
    const { wrapper } = await montar();

    await boton(wrapper, 'Agregar receso')?.trigger('click');

    const filas = filasDeVistaPrevia(wrapper);

    expect(wrapper.findAll('.receso-fila')).toHaveLength(1);
    expect(filas[1]).toEqual(['—', '08:45', '09:00', 'Receso (15 min)']);
    expect(filas[2]).toEqual(['2', '09:00', '09:45', 'Hora pedagógica']);
  });

  it('quitar un receso elimina ese y conserva los valores de los demás', async () => {
    const { wrapper } = await montar();
    await boton(wrapper, 'Agregar receso')?.trigger('click');
    await boton(wrapper, 'Agregar receso')?.trigger('click');
    const duraciones = wrapper.findAll<HTMLInputElement>('.receso-fila input');
    await duraciones[1]?.setValue('40');

    await wrapper.find('.receso-fila .quitar').trigger('click');

    expect(wrapper.findAll('.receso-fila')).toHaveLength(1);
    expect(wrapper.find<HTMLInputElement>('.receso-fila input').element.value).toBe('40');
    expect(wrapper.text()).toContain('Receso (40 min)');
  });

  it('deja de ofrecer recesos cuando ya hay uno después de cada hora', async () => {
    vi.mocked(configuracionHorarioService.consultar).mockResolvedValue(
      jornadaDePrueba({ cantidadHoras: 2 }),
    );
    const { wrapper } = await montar();

    await boton(wrapper, 'Agregar receso')?.trigger('click');

    expect(boton(wrapper, 'Agregar receso')?.attributes('disabled')).toBeDefined();
  });

  it('Volver a Configuración regresa al panel del Director sin guardar', async () => {
    const { wrapper, router } = await montar();

    await boton(wrapper, 'Volver a Configuración')?.trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('director-administracion');
    expect(configuracionHorarioService.guardar).not.toHaveBeenCalled();
  });
});

describe('ConfiguracionHorarioView: guardado', () => {
  it('envía los parámetros, avisa el éxito y vuelve a Configuración', async () => {
    vi.mocked(configuracionHorarioService.guardar).mockResolvedValue(
      jornadaDePrueba({ duracionHoraMin: 50 }),
    );
    const { wrapper, router } = await montar();
    await campo(wrapper, 'Duración de la hora').setValue('50');
    await boton(wrapper, 'Agregar receso')?.trigger('click');

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(configuracionHorarioService.guardar).toHaveBeenCalledWith('a27', {
      horaInicio: '08:00',
      duracionHoraMin: 50,
      cantidadHoras: 8,
      recesos: [{ despuesDeHora: 1, duracionMin: 15 }],
    });
    expect(useNotificacionesStore().cola.map((n) => n.mensaje)).toContain(
      'La configuración de horario se guardó correctamente.',
    );
    expect(router.currentRoute.value.name).toBe('director-administracion');
  });

  it('si el servidor rechaza el guardado muestra su mensaje y se queda en la pantalla', async () => {
    vi.mocked(configuracionHorarioService.guardar).mockRejectedValue(
      errorApi(
        409,
        'FRANJA_EN_USO',
        'No se puede reducir la cantidad de horas pedagógicas: 3 horarios ya usan la hora 8.',
      ),
    );
    const { wrapper, router } = await montar();
    await campo(wrapper, 'Cantidad de horas').setValue('6');

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toBe(
      'No se puede reducir la cantidad de horas pedagógicas: 3 horarios ya usan la hora 8.',
    );
    expect(router.currentRoute.value.name).toBe('director-configuracion-horario');
    expect(useNotificacionesStore().cola).toHaveLength(0);
  });

  it('el mensaje de un guardado rechazado se borra al reintentar', async () => {
    vi.mocked(configuracionHorarioService.guardar)
      .mockRejectedValueOnce(errorApi(409, 'CLASES_INICIADAS', 'Las clases ya iniciaron.'))
      .mockResolvedValueOnce(jornadaDePrueba({ cantidadHoras: 6 }));
    const { wrapper } = await montar();
    await campo(wrapper, 'Cantidad de horas').setValue('6');
    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(true);

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });

  it('no envía nada si los datos no son válidos', async () => {
    const { wrapper } = await montar();
    await campo(wrapper, 'Duración de la hora').setValue('0');

    await boton(wrapper, 'Guardar')?.trigger('click');

    expect(configuracionHorarioService.guardar).not.toHaveBeenCalled();
  });

  it('«Volver a Configuración» está arriba, en la cabecera, y abajo queda solo «Guardar»', async () => {
    const { wrapper } = await montar();

    const cabecera = wrapper.get('.page-header');
    const acciones = wrapper.get('.acciones');

    expect(cabecera.text()).toContain('Volver a Configuración');
    expect(acciones.text()).not.toContain('Volver a Configuración');
    expect(acciones.text()).toContain('Guardar');
  });
});
