import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { h, nextTick } from 'vue';
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import { useAsistenciaStore } from '@/modules/asistencia/stores/asistenciaStore';
import type {
  AlumnoDelDia,
  DatosRegistro,
  DiaDeAsistencia,
  TipoDia,
} from '@/modules/asistencia/types/Asistencia';
import AsistenciaDiariaView from '@/modules/asistencia/views/AsistenciaDiariaView.vue';
import { useConfirmacionStore } from '@/shared/stores/useConfirmacionStore';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

vi.mock('@/modules/asistencia/services/asistenciaService');

const configuracionAxios = { headers: {} } as InternalAxiosRequestConfig;

/** Error de la API tal como lo devuelve el servidor, con su mensaje y, si lo tiene, su código. */
function errorApi(status: number, mensaje: string, codigo?: string) {
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, configuracionAxios, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracionAxios,
    data: { statusCode: status, message: mensaje, codigo },
  });
}

/** Promesa que se resuelve cuando el test lo decide, para observar el estado mientras se guarda. */
function diferida<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: unknown) => void;
  const promesa = new Promise<T>((res, rej) => {
    resolver = res;
    rechazar = rej;
  });
  return { promesa, resolver, rechazar };
}

function alumno(
  id: string,
  registro: DatosRegistro | null = null,
  parcial: Partial<AlumnoDelDia> = {},
): AlumnoDelDia {
  return {
    matriculaId: id,
    nombres: `Nombre${id}`,
    apellidoPaterno: `Paterno${id}`,
    apellidoMaterno: `Materno${id}`,
    dni: `1234567${id}`,
    registro,
    ...parcial,
  };
}

function dia(
  tipoDia: TipoDia,
  registroExiste: boolean,
  alumnos: AlumnoDelDia[] = [alumno('1'), alumno('2'), alumno('3')],
): DiaDeAsistencia {
  return {
    seccion: { id: 's1', nombre: 'A', grado: '3ro de Secundaria' },
    fecha: '2026-10-29',
    tipoDia,
    anioEscolar: { inicio: '2026-03-16', fin: '2026-12-18' },
    editable: tipoDia === 'HOY',
    registroExiste,
    alumnos,
  };
}

/** Hoy ya registrado: 1 presente, 2 tardanza con observación, 3 ausente. */
function hoyRegistrado(): DiaDeAsistencia {
  return dia('HOY', true, [
    alumno('1', { estado: 'PRESENTE', observacion: null }),
    alumno('2', { estado: 'TARDANZA', observacion: 'Bus' }),
    alumno('3', { estado: 'AUSENTE', observacion: null }),
  ]);
}

const montados: VueWrapper[] = [];

async function montar(respuesta: DiaDeAsistencia) {
  vi.mocked(asistenciaService.consultar).mockResolvedValue(respuesta);
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/tutor/asistencia', name: 'tutor-asistencia', component: AsistenciaDiariaView },
      {
        path: '/tutor/asistencia/reporte',
        name: 'tutor-asistencia-reporte',
        component: { template: '<div />' },
      },
      {
        path: '/tutor/asistencia/justificaciones',
        name: 'tutor-asistencia-justificaciones',
        component: { template: '<div />' },
      },
    ],
  });
  await router.push({ name: 'tutor-asistencia' });
  const wrapper = mount(AsistenciaDiariaView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

function boton(wrapper: VueWrapper, texto: string) {
  return wrapper.findAll('button').find((b) => b.text() === texto);
}

function casilla(wrapper: VueWrapper, fila: number, estado: string) {
  return wrapper
    .findAll('tbody tr')
    [fila]!.find<HTMLInputElement>(`input[type="checkbox"][aria-label^="${estado}:"]`);
}

function textoDeBadge(wrapper: VueWrapper): string | undefined {
  return wrapper.find('.base-badge-estado').exists()
    ? wrapper.find('.base-badge-estado').text()
    : undefined;
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('AsistenciaDiariaView: pestañas', () => {
  it('muestra las dos pestañas con «Registro diario» marcada', async () => {
    const wrapper = await montar(hoyRegistrado());
    const pestanas = wrapper.find('nav[aria-label="Secciones de asistencia"]');

    expect(pestanas.text()).toContain('Registro diario');
    expect(pestanas.text()).toContain('Reporte');
    expect(pestanas.find('[aria-current="page"]').text()).toBe('Registro diario');
  });
});

describe('AsistenciaDiariaView: encabezado', () => {
  it('carga hoy al montar, sin pedir una fecha', async () => {
    await montar(dia('HOY', false));

    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
    expect(vi.mocked(asistenciaService.consultar).mock.calls[0]?.[0]).toBeUndefined();
  });

  it('muestra el título con grado, sección y fecha corta, y el subtítulo', async () => {
    const wrapper = await montar(dia('HOY', false));

    expect(wrapper.find('h1').text()).toBe('Asistencia diaria — 3ro de Secundaria A — 29-oct');
    expect(wrapper.text()).toContain(
      'Registro oficial de asistencia para la sección correspondiente a la fecha seleccionada.',
    );
  });

  it.each([
    ['pendiente', dia('HOY', false), 'Pendiente de registro'],
    ['registrado', hoyRegistrado(), 'Registrado'],
    ['consulta', dia('PASADO', true), 'Registrado'],
  ])('en modo %s la insignia dice «%s»', async (_modo, respuesta, texto) => {
    const wrapper = await montar(respuesta);

    expect(textoDeBadge(wrapper)).toBe(texto);
  });

  it('al editar la insignia dice «Editando registro»', async () => {
    const wrapper = await montar(hoyRegistrado());

    await boton(wrapper, 'Editar registro')?.trigger('click');

    expect(textoDeBadge(wrapper)).toBe('Editando registro');
  });

  it('solo la consulta de un día pasado muestra la nota «Solo lectura»', async () => {
    expect((await montar(dia('PASADO', true))).text()).toContain('Solo lectura');
    expect((await montar(hoyRegistrado())).text()).not.toContain('Solo lectura');
  });

  it('la nota «Solo lectura» lleva el tono informativo de las etiquetas de estado', async () => {
    const wrapper = await montar(dia('PASADO', true));

    expect(wrapper.find('.base-badge-estado--info').text()).toBe('Solo lectura');
  });

  it.each([
    ['sinClases', dia('SIN_CLASES', false)],
    ['futuro', dia('FUTURO', false)],
    ['sinRegistro', dia('PASADO', false)],
    ['fueraDelAnio', dia('FUERA_DEL_ANIO', false, [])],
  ])('en modo %s no hay insignia', async (_modo, respuesta) => {
    const wrapper = await montar(respuesta);

    expect(textoDeBadge(wrapper)).toBeUndefined();
  });
});

describe('AsistenciaDiariaView: aviso de cierre del día', () => {
  const AVISO =
    'Puede registrar o corregir la asistencia de hoy hasta las 11:59 p. m. (hora de Lima). Después, el día se cierra y solo podrá consultarse.';

  it.each([
    ['pendiente', dia('HOY', false)],
    ['registrado', hoyRegistrado()],
  ])('en modo %s muestra el aviso informativo', async (_modo, respuesta) => {
    const wrapper = await montar(respuesta);

    const aviso = wrapper.find('.base-alerta--info');
    expect(aviso.exists()).toBe(true);
    expect(aviso.text()).toBe(AVISO);
  });

  it('en modo editando muestra el aviso informativo', async () => {
    const wrapper = await montar(hoyRegistrado());

    await boton(wrapper, 'Editar registro')?.trigger('click');

    expect(wrapper.find('.base-alerta--info').text()).toBe(AVISO);
  });

  it.each([
    ['consulta', dia('PASADO', true)],
    ['sinRegistro', dia('PASADO', false)],
    ['futuro', dia('FUTURO', false)],
    ['sinClases', dia('SIN_CLASES', false)],
    ['fueraDelAnio', dia('FUERA_DEL_ANIO', false, [])],
  ])('en modo %s no muestra el aviso', async (_modo, respuesta) => {
    const wrapper = await montar(respuesta);

    expect(wrapper.find('.base-alerta--info').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('11:59 p. m.');
  });

  it('con un error de carga no muestra el aviso', async () => {
    const wrapper = await montar(dia('HOY', false));
    vi.mocked(asistenciaService.consultar).mockRejectedValue(errorApi(400, 'Falló la consulta.'));

    await wrapper.find('input[type="date"]').setValue('2026-10-20');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(wrapper.find('.base-alerta--info').exists()).toBe(false);
  });

  it('mientras no hay un día visible no muestra el aviso', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar).mockReturnValue(espera.promesa);
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'inicio', component: { template: '<div />' } },
        { path: '/tutor/asistencia', name: 'tutor-asistencia', component: { template: '<div />' } },
        {
          path: '/tutor/asistencia/reporte',
          name: 'tutor-asistencia-reporte',
          component: { template: '<div />' },
        },
        {
          path: '/tutor/asistencia/justificaciones',
          name: 'tutor-asistencia-justificaciones',
          component: { template: '<div />' },
        },
      ],
    });
    const wrapper = mount(AsistenciaDiariaView, {
      global: { plugins: [pinia, router] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.find('.base-alerta--info').exists()).toBe(false);

    espera.resolver(dia('HOY', false));
    await flushPromises();
  });
});

describe('AsistenciaDiariaView: mensajes de los días sin registro posible', () => {
  it.each([
    [dia('SIN_CLASES', false), 'No hay clases', 'Los sábados y domingos no hay clases.'],
    [
      dia('FUTURO', false),
      'Aún no es esa fecha',
      'Solo se puede registrar la asistencia del día de hoy.',
    ],
    [
      dia('PASADO', false),
      'Sin registro',
      'No se registró la asistencia de ese día y ya no se puede completar.',
    ],
    [
      dia('FUERA_DEL_ANIO', false, []),
      'Fuera del año escolar',
      'El año escolar va del 16/03/2026 al 18/12/2026. No se registra asistencia fuera de esas fechas.',
    ],
  ])('muestra el mensaje y ni tabla, ni resumen ni botones', async (respuesta, titulo, texto) => {
    const wrapper = await montar(respuesta);

    expect(wrapper.text()).toContain(titulo);
    expect(wrapper.text()).toContain(texto);
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Total alumnos');
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('con esos días el selector de fecha sigue disponible para elegir otro', async () => {
    const wrapper = await montar(dia('SIN_CLASES', false));

    expect(wrapper.find('input[type="date"]').exists()).toBe(true);
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.disabled).toBe(false);
  });

  it('una sección sin alumnos lo avisa, no muestra la tabla y deja «Guardar» deshabilitado', async () => {
    const wrapper = await montar(dia('HOY', false, []));

    expect(wrapper.text()).toContain('La sección no tiene alumnos con matrícula confirmada.');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
    expect(boton(wrapper, 'Marcar todos como Presente')?.attributes('disabled')).toBeDefined();
  });
});

describe('AsistenciaDiariaView: fecha fuera del año escolar', () => {
  it('no muestra insignia, aviso de cierre, tarjetas, tabla ni botones', async () => {
    const wrapper = await montar({ ...dia('FUERA_DEL_ANIO', false, []), fecha: '2027-01-10' });

    expect(textoDeBadge(wrapper)).toBeUndefined();
    expect(wrapper.find('.base-alerta--info').exists()).toBe(false);
    expect(wrapper.find('.tarjetas-resumen__tarjeta').exists()).toBe(false);
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('el selector de fecha queda habilitado y limitado al año escolar con min y max', async () => {
    const wrapper = await montar(dia('FUERA_DEL_ANIO', false, []));
    const entrada = wrapper.find<HTMLInputElement>('input[type="date"]');

    expect(entrada.element.disabled).toBe(false);
    expect(entrada.attributes('min')).toBe('2026-03-16');
    expect(entrada.attributes('max')).toBe('2026-12-18');
  });

  it('en cualquier día el selector lleva min y max del año escolar', async () => {
    const wrapper = await montar(dia('HOY', false));
    const entrada = wrapper.find('input[type="date"]');

    expect(entrada.attributes('min')).toBe('2026-03-16');
    expect(entrada.attributes('max')).toBe('2026-12-18');
  });

  it('teclear una fecha fuera del rango sigue pidiendo ese día', async () => {
    const wrapper = await montar(dia('HOY', false));
    vi.mocked(asistenciaService.consultar).mockResolvedValue({
      ...dia('FUERA_DEL_ANIO', false, []),
      fecha: '2027-01-10',
    });

    await wrapper.find('input[type="date"]').setValue('2027-01-10');
    await flushPromises();

    expect(asistenciaService.consultar).toHaveBeenLastCalledWith('2027-01-10');
    expect(wrapper.text()).toContain('Fuera del año escolar');
  });
});

describe('AsistenciaDiariaView: «Marcar todos como Presente» según el modo', () => {
  it.each([
    ['registrado', hoyRegistrado()],
    ['consulta', dia('PASADO', true)],
    ['sinRegistro', dia('PASADO', false)],
    ['futuro', dia('FUTURO', false)],
    ['sinClases', dia('SIN_CLASES', false)],
    ['fueraDelAnio', dia('FUERA_DEL_ANIO', false, [])],
  ])('no se muestra en %s', async (_modo, respuesta) => {
    const wrapper = await montar(respuesta);

    expect(boton(wrapper, 'Marcar todos como Presente')).toBeUndefined();
  });

  it('se muestra en pendiente y en editando', async () => {
    const pendiente = await montar(dia('HOY', false));
    expect(useAsistenciaStore().modo).toBe('pendiente');
    expect(boton(pendiente, 'Marcar todos como Presente')).toBeDefined();

    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');

    expect(useAsistenciaStore().modo).toBe('editando');
    expect(boton(wrapper, 'Marcar todos como Presente')).toBeDefined();
  });
});

describe('AsistenciaDiariaView: pendiente de registro', () => {
  it('muestra «Marcar todos como Presente» y «Guardar» deshabilitado', async () => {
    const wrapper = await montar(dia('HOY', false));

    expect(boton(wrapper, 'Marcar todos como Presente')).toBeDefined();
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
    expect(boton(wrapper, 'Editar registro')).toBeUndefined();
  });

  it('«Guardar» se habilita cuando todos tienen estado', async () => {
    const wrapper = await montar(dia('HOY', false));

    await casilla(wrapper, 0, 'Presente').setValue(true);
    await casilla(wrapper, 1, 'Tardanza').setValue(true);
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeDefined();
    await casilla(wrapper, 2, 'Inasistencia').setValue(true);

    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeUndefined();
  });

  it('«Marcar todos como Presente» marca a todos, habilita «Guardar» y no envía nada', async () => {
    const wrapper = await montar(dia('HOY', false));

    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    for (const fila of [0, 1, 2]) {
      expect(casilla(wrapper, fila, 'Presente').element.checked).toBe(true);
    }
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeUndefined();
    expect(asistenciaService.registrarHoy).not.toHaveBeenCalled();
  });

  it('las casillas de un alumno son excluyentes', async () => {
    const wrapper = await montar(dia('HOY', false));

    await casilla(wrapper, 0, 'Presente').setValue(true);
    await casilla(wrapper, 0, 'Tardanza').setValue(true);

    expect(casilla(wrapper, 0, 'Presente').element.checked).toBe(false);
    expect(casilla(wrapper, 0, 'Tardanza').element.checked).toBe(true);
    expect(casilla(wrapper, 0, 'Inasistencia').element.checked).toBe(false);
    expect(casilla(wrapper, 1, 'Tardanza').element.checked).toBe(false);
  });

  it('volver a pulsar la casilla ya marcada la deja marcada', async () => {
    const wrapper = await montar(dia('HOY', false));
    await casilla(wrapper, 0, 'Presente').setValue(true);

    await casilla(wrapper, 0, 'Presente').setValue(false);

    expect(casilla(wrapper, 0, 'Presente').element.checked).toBe(true);
    expect(useAsistenciaStore().borrador['1']?.estado).toBe('PRESENTE');
  });

  it('cada casilla nombra al estudiante en su etiqueta accesible', async () => {
    const wrapper = await montar(dia('HOY', false));

    expect(casilla(wrapper, 0, 'Presente').attributes('aria-label')).toBe(
      'Presente: Nombre1 Paterno1 Materno1',
    );
  });

  it('la observación escrita pasa al borrador y admite hasta 500 caracteres', async () => {
    const wrapper = await montar(dia('HOY', false));
    const fila = wrapper.findAll('tbody tr')[0]!;
    const entrada = fila.find('textarea');

    await entrada.setValue('Llegó con permiso');

    expect(fila.find('input[type="text"]').exists()).toBe(false);
    expect(useAsistenciaStore().borrador['1']?.observacion).toBe('Llegó con permiso');
    expect(entrada.attributes('maxlength')).toBe('500');
    expect(entrada.attributes('rows')).toBe('1');
    expect(entrada.attributes('placeholder')).toBe('Observación opcional...');
    expect(entrada.attributes('aria-label')).toBe('Observación de Nombre1 Paterno1 Materno1');
  });

  it('la observación crece en vertical al escribir y al cambiar el borrador desde la tienda', async () => {
    const alturaContenido = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(84);
    const wrapper = await montar(dia('HOY', false));
    const entrada = wrapper.findAll('tbody tr')[0]!.find<HTMLTextAreaElement>('textarea');

    await entrada.setValue('x'.repeat(400));
    expect(entrada.element.style.height).toBe('84px');

    alturaContenido.mockReturnValue(126);
    useAsistenciaStore().observar('1', 'y'.repeat(500));
    await flushPromises();
    expect(entrada.element.style.height).toBe('126px');
    alturaContenido.mockRestore();
  });

  it('Enter en la observación no escribe un salto de línea', async () => {
    const wrapper = await montar(dia('HOY', false));
    const entrada = wrapper.findAll('tbody tr')[0]!.find('textarea');
    const evento = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true });

    entrada.element.dispatchEvent(evento);

    expect(evento.defaultPrevented).toBe(true);
  });

  it('«Guardar» registra el día y avisa con «Asistencia guardada»', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockResolvedValue(hoyRegistrado());
    const wrapper = await montar(dia('HOY', false));
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.registrarHoy).toHaveBeenCalledTimes(1);
    expect(useNotificacionesStore().cola.map((n) => [n.tipo, n.mensaje])).toEqual([
      ['exito', 'Asistencia guardada'],
    ]);
    expect(textoDeBadge(wrapper)).toBe('Registrado');
    expect(boton(wrapper, 'Editar registro')).toBeDefined();
  });

  it('mientras guarda, «Guardar» muestra la carga y todo queda deshabilitado', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.registrarHoy).mockReturnValue(espera.promesa);
    const wrapper = await montar(dia('HOY', false));
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    await boton(wrapper, 'Guardar')?.trigger('click');

    const guardar = boton(wrapper, 'Guardar');
    expect(guardar?.attributes('disabled')).toBeDefined();
    expect(guardar?.attributes('aria-busy')).toBe('true');
    expect(boton(wrapper, 'Marcar todos como Presente')?.attributes('disabled')).toBeDefined();
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.disabled).toBe(true);
    await guardar?.trigger('click');
    expect(asistenciaService.registrarHoy).toHaveBeenCalledTimes(1);

    espera.resolver(hoyRegistrado());
    await flushPromises();
  });

  it('si guardar falla sin código conocido muestra el mensaje, conserva lo marcado y no recarga', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockRejectedValue(
      errorApi(400, 'No se pudo guardar la asistencia.'),
    );
    const wrapper = await montar(dia('HOY', false));
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain('No se pudo guardar la asistencia.');
    expect(casilla(wrapper, 1, 'Presente').element.checked).toBe(true);
    expect(useNotificacionesStore().cola).toHaveLength(0);
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeUndefined();
  });

  it.each([
    ['REGISTRO_YA_EXISTE', 409, 'Ya existe el registro de asistencia de hoy.'],
    ['REGISTRO_NO_EXISTE', 404, 'Aún no existe el registro de asistencia de hoy.'],
    ['MATRICULA_AJENA', 400, 'La matrícula no pertenece a la sección.'],
    ['SIN_CLASES_HOY', 400, 'Hoy no hay clases.'],
    [
      'FUERA_DEL_ANIO',
      400,
      'Hoy está fuera del año escolar (del 16/03/2026 al 18/12/2026); no se puede registrar asistencia.',
    ],
  ])(
    'si guardar falla con %s muestra el mensaje y recarga el día de hoy sin fecha',
    async (codigo, status, mensaje) => {
      vi.mocked(asistenciaService.registrarHoy).mockRejectedValue(
        errorApi(status, mensaje, codigo),
      );
      const wrapper = await montar(dia('HOY', false));
      await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');
      vi.mocked(asistenciaService.consultar).mockResolvedValue(hoyRegistrado());

      await boton(wrapper, 'Guardar')?.trigger('click');
      await flushPromises();

      expect(asistenciaService.consultar).toHaveBeenCalledTimes(2);
      expect(vi.mocked(asistenciaService.consultar).mock.calls[1]?.[0]).toBeUndefined();
      expect(wrapper.find('[role="alert"]').text()).toContain(mensaje);
      expect(boton(wrapper, 'Editar registro')).toBeDefined();
      expect(boton(wrapper, 'Guardar')).toBeUndefined();
    },
  );

  it('si la recarga tras un error de guardado también falla, la alerta se muestra y nada se rompe', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockRejectedValue(
      errorApi(409, 'Ya existe el registro de asistencia de hoy.', 'REGISTRO_YA_EXISTE'),
    );
    const wrapper = await montar(dia('HOY', false));
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');
    vi.mocked(asistenciaService.consultar).mockRejectedValue(
      errorApi(400, 'No se pudo consultar la asistencia.'),
    );

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.consultar).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[role="alert"]').text()).toContain('No se pudo consultar la asistencia.');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('si la lista cambió (ALUMNOS_INCOMPLETOS) muestra el mensaje y recarga el día', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockRejectedValue(
      errorApi(400, 'La lista de alumnos cambió.', 'ALUMNOS_INCOMPLETOS'),
    );
    const wrapper = await montar(dia('HOY', false));
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');
    vi.mocked(asistenciaService.consultar).mockResolvedValue(
      dia('HOY', false, [alumno('1'), alumno('2'), alumno('3'), alumno('4')]),
    );

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.consultar).toHaveBeenCalledTimes(2);
    expect(vi.mocked(asistenciaService.consultar).mock.calls[1]?.[0]).toBeUndefined();
    expect(wrapper.find('[role="alert"]').text()).toContain('La lista de alumnos cambió.');
    expect(wrapper.findAll('tbody tr')).toHaveLength(4);
  });
});

describe('AsistenciaDiariaView: registrado y edición', () => {
  it('muestra «Editar registro» y cada alumno con su estado y su observación como texto', async () => {
    const wrapper = await montar(hoyRegistrado());

    expect(boton(wrapper, 'Editar registro')).toBeDefined();
    expect(boton(wrapper, 'Guardar')).toBeUndefined();
    const filas = wrapper.findAll('tbody tr');
    expect(filas.map((f) => f.find('.base-badge-estado').text())).toEqual([
      'Presente',
      'Tardanza',
      'Inasistencia',
    ]);
    expect(filas.map((f) => f.findAll('td')[3]!.text())).toEqual(['—', 'Bus', '—']);
    expect(wrapper.find('tbody input').exists()).toBe(false);
    expect(wrapper.find('tbody textarea').exists()).toBe(false);
  });

  it('solo las filas de tardanza e inasistencia llevan un fondo de realce', async () => {
    const wrapper = await montar(hoyRegistrado());

    const realzadas = wrapper
      .findAll('tbody tr')
      .map((f) => f.classes().some((c) => c.includes('tabla-asistencia__fila--')));
    expect(realzadas).toEqual([false, true, true]);
  });

  it('«Editar registro» muestra «Cancelar» y «Guardar cambios» deshabilitado hasta que algo cambie', async () => {
    const wrapper = await montar(hoyRegistrado());

    await boton(wrapper, 'Editar registro')?.trigger('click');

    expect(boton(wrapper, 'Cancelar')).toBeDefined();
    expect(boton(wrapper, 'Guardar cambios')?.attributes('disabled')).toBeDefined();
    expect(casilla(wrapper, 0, 'Presente').attributes('disabled')).toBeUndefined();

    await casilla(wrapper, 0, 'Inasistencia').setValue(true);

    expect(boton(wrapper, 'Guardar cambios')?.attributes('disabled')).toBeUndefined();
  });

  it('al editar el selector de fecha queda deshabilitado', async () => {
    const wrapper = await montar(hoyRegistrado());

    await boton(wrapper, 'Editar registro')?.trigger('click');

    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.disabled).toBe(true);
  });

  it('al editar la barra muestra «Marcar todos como Presente», «Cancelar» y «Guardar cambios», en ese orden', async () => {
    const wrapper = await montar(hoyRegistrado());

    await boton(wrapper, 'Editar registro')?.trigger('click');

    expect(
      wrapper
        .find('.asistencia__acciones')
        .findAll('button')
        .map((b) => b.text()),
    ).toEqual(['Marcar todos como Presente', 'Cancelar', 'Guardar cambios']);
  });

  it('al editar, «Marcar todos como Presente» marca a todos en el borrador sin llamar al servicio y habilita «Guardar cambios»', async () => {
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');

    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    for (const fila of [0, 1, 2]) {
      expect(casilla(wrapper, fila, 'Presente').element.checked).toBe(true);
    }
    expect(boton(wrapper, 'Guardar cambios')?.attributes('disabled')).toBeUndefined();
    expect(asistenciaService.corregirHoy).not.toHaveBeenCalled();
    expect(asistenciaService.registrarHoy).not.toHaveBeenCalled();
  });

  it('al editar, «Marcar todos como Presente» no habilita «Guardar cambios» si todos ya eran Presente', async () => {
    const wrapper = await montar(
      dia('HOY', true, [
        alumno('1', { estado: 'PRESENTE', observacion: null }),
        alumno('2', { estado: 'PRESENTE', observacion: null }),
      ]),
    );
    await boton(wrapper, 'Editar registro')?.trigger('click');

    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    expect(boton(wrapper, 'Guardar cambios')?.attributes('disabled')).toBeDefined();
  });

  it('«Cancelar» tras «Marcar todos como Presente» restaura los estados guardados', async () => {
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    await boton(wrapper, 'Cancelar')?.trigger('click');

    expect(wrapper.findAll('tbody tr').map((f) => f.find('.base-badge-estado').text())).toEqual([
      'Presente',
      'Tardanza',
      'Inasistencia',
    ]);
    expect(asistenciaService.corregirHoy).not.toHaveBeenCalled();
  });

  it('«Guardar cambios» tras «Marcar todos como Presente» corrige solo a quienes dejaron de ser Presente', async () => {
    vi.mocked(asistenciaService.corregirHoy).mockResolvedValue(hoyRegistrado());
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    await boton(wrapper, 'Guardar cambios')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.corregirHoy).toHaveBeenCalledWith([
      { matriculaId: '2', estado: 'PRESENTE' },
      { matriculaId: '3', estado: 'PRESENTE' },
    ]);
  });

  it('mientras guarda los cambios, «Marcar todos como Presente» queda deshabilitado', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.corregirHoy).mockReturnValue(espera.promesa);
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await casilla(wrapper, 0, 'Inasistencia').setValue(true);

    await boton(wrapper, 'Guardar cambios')?.trigger('click');

    expect(boton(wrapper, 'Marcar todos como Presente')?.attributes('disabled')).toBeDefined();

    espera.resolver(hoyRegistrado());
    await flushPromises();
  });

  it('«Cancelar» descarta lo cambiado y vuelve a «Registrado»', async () => {
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await casilla(wrapper, 0, 'Inasistencia').setValue(true);

    await boton(wrapper, 'Cancelar')?.trigger('click');

    expect(textoDeBadge(wrapper)).toBe('Registrado');
    expect(wrapper.findAll('tbody tr')[0]!.find('.base-badge-estado').text()).toBe('Presente');
  });

  it('«Guardar cambios» corrige solo lo cambiado y avisa con «Cambios guardados»', async () => {
    vi.mocked(asistenciaService.corregirHoy).mockResolvedValue(hoyRegistrado());
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await casilla(wrapper, 0, 'Inasistencia').setValue(true);

    await boton(wrapper, 'Guardar cambios')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.corregirHoy).toHaveBeenCalledWith([
      { matriculaId: '1', estado: 'AUSENTE' },
    ]);
    expect(useNotificacionesStore().cola.map((n) => n.mensaje)).toEqual(['Cambios guardados']);
    expect(boton(wrapper, 'Editar registro')).toBeDefined();
  });

  it('mientras guarda los cambios, «Guardar cambios» muestra la carga y «Cancelar» se bloquea', async () => {
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.corregirHoy).mockReturnValue(espera.promesa);
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await casilla(wrapper, 0, 'Inasistencia').setValue(true);

    await boton(wrapper, 'Guardar cambios')?.trigger('click');

    expect(boton(wrapper, 'Guardar cambios')?.attributes('disabled')).toBeDefined();
    expect(boton(wrapper, 'Guardar cambios')?.attributes('aria-busy')).toBe('true');
    expect(boton(wrapper, 'Cancelar')?.attributes('disabled')).toBeDefined();

    espera.resolver(hoyRegistrado());
    await flushPromises();
  });
});

describe('AsistenciaDiariaView: consulta de un día pasado', () => {
  it('muestra el estado y la observación como texto, sin controles ni botones de acción', async () => {
    const wrapper = await montar(
      dia('PASADO', true, [alumno('1', { estado: 'AUSENTE', observacion: 'Enfermo' })]),
    );

    const fila = wrapper.find('tbody tr');
    expect(fila.find('.base-badge-estado').text()).toBe('Inasistencia');
    expect(fila.findAll('td')[3]!.text()).toBe('Enfermo');
    expect(wrapper.find('tbody input').exists()).toBe(false);
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it.each([
    ['registrado', 'HOY' as const],
    ['consulta', 'PASADO' as const],
  ])(
    'en modo %s una observación larga sin espacios se recorta a una línea y el texto completo va en el título',
    async (_modo, tipoDia) => {
      const larga = 'v' + 'o'.repeat(499);
      const wrapper = await montar(
        dia(tipoDia, true, [alumno('1', { estado: 'TARDANZA', observacion: larga })]),
      );

      const observacion = wrapper
        .find('tbody tr')
        .findAll('td')[3]!
        .find('.tabla-asistencia__observacion');
      expect(observacion.exists()).toBe(true);
      expect(observacion.attributes('title')).toBe(larga);
      expect(observacion.text()).toBe(larga);
    },
  );

  it('sin observación la celda muestra «—» y no lleva título', async () => {
    const wrapper = await montar(
      dia('PASADO', true, [alumno('1', { estado: 'PRESENTE', observacion: null })]),
    );

    const celda = wrapper.find('tbody tr').findAll('td')[3]!;
    expect(celda.text()).toBe('—');
    expect(celda.find('[title]').exists()).toBe(false);
  });
});

describe('AsistenciaDiariaView: fecha', () => {
  it('cambiar la fecha pide ese día', async () => {
    const wrapper = await montar(dia('HOY', false));
    vi.mocked(asistenciaService.consultar).mockResolvedValue({
      ...dia('PASADO', true),
      fecha: '2026-10-28',
    });

    await wrapper.find('input[type="date"]').setValue('2026-10-28');
    await flushPromises();

    expect(asistenciaService.consultar).toHaveBeenLastCalledWith('2026-10-28');
    expect(wrapper.find('h1').text()).toContain('28-oct');
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.value).toBe('2026-10-28');
  });

  it('el error tardío de una fecha ya reemplazada no muestra alerta ni oculta la tabla', async () => {
    const wrapper = await montar(dia('HOY', false));
    const primera = diferida<DiaDeAsistencia>();
    const segunda = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);

    await wrapper.find('input[type="date"]').setValue('0002-10-28');
    await wrapper.find('input[type="date"]').setValue('2026-10-28');
    segunda.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
    await flushPromises();
    primera.rechazar(errorApi(400, 'La fecha debe existir en el calendario.'));
    await flushPromises();

    expect(wrapper.find('h1').text()).toContain('28-oct');
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.find('table').exists()).toBe(true);
  });

  it('una fecha vacía se ignora', async () => {
    const wrapper = await montar(dia('HOY', false));

    await wrapper.find('input[type="date"]').setValue('');
    await flushPromises();

    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
  });

  it('el selector tiene etiqueta y muestra la fecha cargada', async () => {
    const wrapper = await montar(dia('HOY', false));

    expect(wrapper.find('label[for]').text()).toBe('Fecha de registro');
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.value).toBe('2026-10-29');
  });

  it('mientras carga, el selector sigue habilitado para seguir tecleando y los botones quedan deshabilitados', async () => {
    const wrapper = await montar(dia('HOY', false));
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar).mockReturnValue(espera.promesa);

    await wrapper.find('input[type="date"]').setValue('2026-10-28');

    expect(useAsistenciaStore().cargando).toBe(true);
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.disabled).toBe(false);
    expect(boton(wrapper, 'Marcar todos como Presente')?.attributes('disabled')).toBeDefined();

    espera.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
    await flushPromises();
  });

  describe('indicador de carga al cambiar de fecha', () => {
    function region(wrapper: VueWrapper) {
      return wrapper.find('[aria-busy="true"]');
    }

    it('con un día ya visible muestra el loader estándar en lugar del contenido mientras llega el nuevo día', async () => {
      const wrapper = await montar(dia('HOY', false));
      expect(wrapper.find('.base-loader').exists()).toBe(false);
      expect(region(wrapper).exists()).toBe(false);
      const espera = diferida<DiaDeAsistencia>();
      vi.mocked(asistenciaService.consultar).mockReturnValue(espera.promesa);

      await wrapper.find('input[type="date"]').setValue('2026-10-28');

      expect(wrapper.find('.base-loader').text()).toContain('Cargando asistencia');
      expect(wrapper.find('.base-loader--normal').exists()).toBe(true);
      expect(wrapper.find('.base-loader--compacto').exists()).toBe(false);
      expect(wrapper.find('table').exists()).toBe(false);
      expect(wrapper.find('input[type="date"]').exists()).toBe(true);

      espera.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
      await flushPromises();

      expect(wrapper.find('.base-loader').exists()).toBe(false);
      expect(region(wrapper).exists()).toBe(false);
      expect(wrapper.find('table').exists()).toBe(true);
    });

    it('si la consulta falla, el indicador también desaparece', async () => {
      const wrapper = await montar(dia('HOY', false));
      const espera = diferida<DiaDeAsistencia>();
      vi.mocked(asistenciaService.consultar).mockReturnValue(espera.promesa);

      await wrapper.find('input[type="date"]').setValue('2026-10-28');
      expect(wrapper.find('.base-loader').exists()).toBe(true);

      espera.rechazar(errorApi(400, 'La fecha debe existir en el calendario.'));
      await flushPromises();

      expect(wrapper.find('.base-loader').exists()).toBe(false);
      expect(region(wrapper).exists()).toBe(false);
    });
  });

  it('muestra la sección como un campo con etiqueta, igual que en el reporte', async () => {
    const wrapper = await montar(dia('HOY', false));

    expect(wrapper.find('.campo-seccion__etiqueta').text()).toBe('Sección');
    expect(wrapper.find('.campo-seccion__valor').text()).toBe('3ro de Secundaria A');
  });
});

describe('AsistenciaDiariaView: salir de la pantalla con cambios sin guardar', () => {
  const MENSAJE =
    'Tiene cambios sin guardar en la asistencia de hoy. Si sale de esta pantalla, se perderán.';

  /**
   * `onBeforeRouteLeave` solo actúa si la vista se muestra desde un `RouterView`: por eso aquí se monta
   * dentro de uno, y no directamente como en el resto de las pruebas.
   */
  async function montarEnRuta(respuesta: DiaDeAsistencia) {
    vi.mocked(asistenciaService.consultar).mockResolvedValue(respuesta);
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'inicio', component: { template: '<div />' } },
        { path: '/tutor/asistencia', name: 'tutor-asistencia', component: AsistenciaDiariaView },
        {
          path: '/tutor/asistencia/reporte',
          name: 'tutor-asistencia-reporte',
          component: { template: '<div />' },
        },
        {
          path: '/tutor/asistencia/justificaciones',
          name: 'tutor-asistencia-justificaciones',
          component: { template: '<div />' },
        },
      ],
    });
    await router.push({ name: 'tutor-asistencia' });
    const wrapper = mount(
      { render: () => h(RouterView) },
      {
        global: { plugins: [pinia, router] },
        attachTo: document.body,
      },
    );
    montados.push(wrapper);
    await flushPromises();
    return wrapper;
  }

  function irAReporte(wrapper: VueWrapper) {
    return wrapper
      .find('nav[aria-label="Secciones de asistencia"]')
      .findAll('a')[1]!
      .trigger('click');
  }

  function ruta(wrapper: VueWrapper): unknown {
    return (wrapper.vm as unknown as { $router: Router }).$router.currentRoute.value.name;
  }

  it('con marcas sin guardar pregunta antes de salir y no navega hasta que se acepte', async () => {
    const wrapper = await montarEnRuta(dia('HOY', false));
    await casilla(wrapper, 0, 'Presente').setValue(true);

    await irAReporte(wrapper);
    await flushPromises();

    expect(useConfirmacionStore().solicitud?.opciones).toMatchObject({
      titulo: 'Salir sin guardar',
      mensaje: MENSAJE,
      textoConfirmar: 'Salir',
      textoCancelar: 'Seguir aquí',
      peligro: true,
    });
    expect(ruta(wrapper)).toBe('tutor-asistencia');
  });

  it('al aceptar sale hacia el reporte', async () => {
    const wrapper = await montarEnRuta(dia('HOY', false));
    await casilla(wrapper, 0, 'Presente').setValue(true);
    await irAReporte(wrapper);
    await flushPromises();

    useConfirmacionStore().responder(true);
    await flushPromises();

    expect(ruta(wrapper)).toBe('tutor-asistencia-reporte');
  });

  it('al cancelar se queda y conserva lo marcado', async () => {
    const wrapper = await montarEnRuta(dia('HOY', false));
    await casilla(wrapper, 0, 'Presente').setValue(true);
    await irAReporte(wrapper);
    await flushPromises();

    useConfirmacionStore().responder(false);
    await flushPromises();

    expect(ruta(wrapper)).toBe('tutor-asistencia');
    expect(useAsistenciaStore().borrador['1']?.estado).toBe('PRESENTE');
  });

  it('sin marcas sale sin preguntar', async () => {
    const wrapper = await montarEnRuta(dia('HOY', false));

    await irAReporte(wrapper);
    await flushPromises();

    expect(useConfirmacionStore().solicitud).toBeNull();
    expect(ruta(wrapper)).toBe('tutor-asistencia-reporte');
  });

  it('con el día ya registrado y sin editar sale sin preguntar', async () => {
    const wrapper = await montarEnRuta(hoyRegistrado());

    await irAReporte(wrapper);
    await flushPromises();

    expect(useConfirmacionStore().solicitud).toBeNull();
    expect(ruta(wrapper)).toBe('tutor-asistencia-reporte');
  });

  it('editando con un cambio pregunta; editando sin cambios no', async () => {
    const sinCambios = await montarEnRuta(hoyRegistrado());
    await boton(sinCambios, 'Editar registro')?.trigger('click');
    await irAReporte(sinCambios);
    await flushPromises();
    expect(useConfirmacionStore().solicitud).toBeNull();
    expect(ruta(sinCambios)).toBe('tutor-asistencia-reporte');

    const conCambio = await montarEnRuta(hoyRegistrado());
    await boton(conCambio, 'Editar registro')?.trigger('click');
    await casilla(conCambio, 0, 'Tardanza').setValue(true);
    await irAReporte(conCambio);
    await flushPromises();
    expect(useConfirmacionStore().solicitud?.opciones.titulo).toBe('Salir sin guardar');
    expect(ruta(conCambio)).toBe('tutor-asistencia');
  });
});

describe('AsistenciaDiariaView: cambiar de fecha con marcas sin guardar', () => {
  const OTRA_FECHA = '2026-10-28';

  /** Hoy pendiente con la primera casilla marcada y los temporizadores simulados desde ahí. */
  async function montarConMarcas() {
    const wrapper = await montar(dia('HOY', false));
    await casilla(wrapper, 0, 'Presente').setValue(true);
    // Solo se simula el temporizador: `flushPromises` necesita el resto de los relojes reales.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    return wrapper;
  }

  /** Teclea una fecha y deja correr la espera antes de preguntar. */
  async function cambiarFecha(wrapper: VueWrapper, fecha: string) {
    await wrapper.find('input[type="date"]').setValue(fecha);
    await vi.advanceTimersByTimeAsync(600);
  }

  function solicitud() {
    return useConfirmacionStore().solicitud;
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('pregunta antes de cargar y no pide la fecha hasta que se acepte', async () => {
    const wrapper = await montarConMarcas();

    await wrapper.find('input[type="date"]').setValue(OTRA_FECHA);
    expect(solicitud()).toBeNull();
    await vi.advanceTimersByTimeAsync(600);

    expect(solicitud()?.opciones).toMatchObject({
      titulo: 'Cambiar de fecha',
      mensaje: 'Hay marcas sin guardar en la asistencia de hoy. Si cambia de fecha, se perderán.',
      textoConfirmar: 'Cambiar de fecha',
      textoCancelar: 'Seguir aquí',
      peligro: true,
    });
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
  });

  it('al aceptar carga la nueva fecha', async () => {
    const wrapper = await montarConMarcas();
    vi.mocked(asistenciaService.consultar).mockResolvedValue({
      ...dia('PASADO', true),
      fecha: OTRA_FECHA,
    });
    await cambiarFecha(wrapper, OTRA_FECHA);

    useConfirmacionStore().responder(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(asistenciaService.consultar).toHaveBeenLastCalledWith(OTRA_FECHA);
    expect(wrapper.find('h1').text()).toContain('28-oct');
  });

  it('al cancelar no carga, conserva lo marcado y el selector vuelve a la fecha cargada', async () => {
    const wrapper = await montarConMarcas();
    await cambiarFecha(wrapper, OTRA_FECHA);
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.value).toBe(OTRA_FECHA);

    useConfirmacionStore().responder(false);
    await vi.advanceTimersByTimeAsync(0);
    await nextTick();

    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
    expect(useAsistenciaStore().borrador['1']?.estado).toBe('PRESENTE');
    expect(casilla(wrapper, 0, 'Presente').element.checked).toBe(true);
    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.value).toBe('2026-10-29');
  });

  it('con solo una observación escrita también pregunta', async () => {
    const wrapper = await montar(dia('HOY', false));
    await wrapper.findAll('tbody tr')[0]!.find('textarea').setValue('Llegó con permiso');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    await cambiarFecha(wrapper, OTRA_FECHA);

    expect(solicitud()).not.toBeNull();
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
  });

  it('con una observación en blanco y sin estados carga de inmediato, sin preguntar', async () => {
    const wrapper = await montar(dia('HOY', false));
    await wrapper.findAll('tbody tr')[0]!.find('textarea').setValue('   ');
    vi.mocked(asistenciaService.consultar).mockResolvedValue({
      ...dia('PASADO', true),
      fecha: OTRA_FECHA,
    });

    await wrapper.find('input[type="date"]').setValue(OTRA_FECHA);
    await flushPromises();

    expect(solicitud()).toBeNull();
    expect(asistenciaService.consultar).toHaveBeenLastCalledWith(OTRA_FECHA);
  });

  it.each([
    ['registrado', hoyRegistrado()],
    ['consulta', dia('PASADO', true)],
  ])('en modo %s nunca pregunta y carga de inmediato', async (_modo, respuesta) => {
    const wrapper = await montar(respuesta);
    vi.mocked(asistenciaService.consultar).mockResolvedValue({
      ...dia('PASADO', true),
      fecha: OTRA_FECHA,
    });

    await wrapper.find('input[type="date"]').setValue(OTRA_FECHA);
    await flushPromises();

    expect(solicitud()).toBeNull();
    expect(asistenciaService.consultar).toHaveBeenLastCalledWith(OTRA_FECHA);
  });

  it('volver a escribir la fecha ya cargada no pregunta', async () => {
    const wrapper = await montarConMarcas();

    await wrapper.find('input[type="date"]').setValue(OTRA_FECHA);
    await vi.advanceTimersByTimeAsync(300);
    await cambiarFecha(wrapper, '2026-10-29');

    expect(solicitud()).toBeNull();
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
  });

  it('varios cambios seguidos abren una sola confirmación y gana el último valor', async () => {
    const wrapper = await montarConMarcas();
    vi.mocked(asistenciaService.consultar).mockResolvedValue({
      ...dia('PASADO', true),
      fecha: '2026-10-27',
    });

    await wrapper.find('input[type="date"]').setValue('2026-10-26');
    await vi.advanceTimersByTimeAsync(300);
    await wrapper.find('input[type="date"]').setValue('2026-10-28');
    await vi.advanceTimersByTimeAsync(300);
    await wrapper.find('input[type="date"]').setValue('2026-10-27');
    await vi.advanceTimersByTimeAsync(599);
    expect(solicitud()).toBeNull();
    await vi.advanceTimersByTimeAsync(1);

    const abierta = solicitud();
    expect(abierta).not.toBeNull();

    // Con la confirmación abierta, otro cambio ni la reemplaza ni abre una segunda.
    await cambiarFecha(wrapper, '2026-10-20');
    expect(solicitud()).toBe(abierta);

    useConfirmacionStore().responder(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(2);
    expect(asistenciaService.consultar).toHaveBeenLastCalledWith('2026-10-27');
  });
});

describe('AsistenciaDiariaView: resumen y tabla', () => {
  it('muestra las cuatro tarjetas con conteos y porcentajes sin decimales sobrantes', async () => {
    const alumnos = Array.from({ length: 8 }, (_, i) =>
      alumno(String(i + 1), {
        estado: i < 6 ? 'PRESENTE' : i === 6 ? 'TARDANZA' : 'AUSENTE',
        observacion: null,
      }),
    );
    const wrapper = await montar(dia('PASADO', true, alumnos));

    const tarjetas = wrapper.findAll('.tarjetas-resumen__tarjeta').map((t) => t.text());

    expect(tarjetas).toEqual([
      'Total alumnos8100%',
      'Presentes675%',
      'Tardanzas112.5%',
      'Inasistencias112.5%',
    ]);
  });

  it('el resumen sigue en vivo las casillas marcadas', async () => {
    const wrapper = await montar(dia('HOY', false));

    await casilla(wrapper, 0, 'Presente').setValue(true);

    expect(wrapper.findAll('.tarjetas-resumen__tarjeta')[1]!.text()).toBe('Presentes133.3%');
  });

  it('la tabla tiene las cuatro columnas y filas con número, nombre completo y DNI', async () => {
    const wrapper = await montar(
      dia('HOY', false, [
        alumno('1'),
        alumno('2', null, { apellidoMaterno: null, nombres: 'Ana María' }),
      ]),
    );

    expect(wrapper.findAll('thead th').map((th) => th.text())).toEqual([
      '#',
      'Estudiante / Alumno',
      'Estado de asistencia',
      'Observación',
    ]);
    const filas = wrapper.findAll('tbody tr');
    expect(filas[0]!.findAll('td')[0]!.text()).toBe('01');
    expect(filas[0]!.findAll('td')[1]!.text()).toContain('Nombre1 Paterno1 Materno1');
    expect(filas[0]!.findAll('td')[1]!.text()).toContain('DNI 12345671');
    expect(filas[1]!.findAll('td')[1]!.text()).toContain('Ana María Paterno2');
    expect(filas[0]!.text()).toContain('Inasistencia');
  });
});

describe('AsistenciaDiariaView: día de una sesión anterior', () => {
  /** Tienda que ya guarda el día de otro tutor, como tras cerrar sesión sin recargar la página. */
  async function montarConDiaAnterior(primeraCarga: Promise<DiaDeAsistencia>) {
    const pinia = createPinia();
    setActivePinia(pinia);
    vi.mocked(asistenciaService.consultar).mockResolvedValueOnce(
      dia('HOY', true, [alumno('9', { estado: 'PRESENTE', observacion: 'Dato ajeno' })]),
    );
    await useAsistenciaStore().cargar();
    vi.mocked(asistenciaService.consultar).mockReturnValueOnce(primeraCarga);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'inicio', component: { template: '<div />' } },
        { path: '/tutor/asistencia', name: 'tutor-asistencia', component: { template: '<div />' } },
        {
          path: '/tutor/asistencia/reporte',
          name: 'tutor-asistencia-reporte',
          component: { template: '<div />' },
        },
        {
          path: '/tutor/asistencia/justificaciones',
          name: 'tutor-asistencia-justificaciones',
          component: { template: '<div />' },
        },
      ],
    });
    const wrapper = mount(AsistenciaDiariaView, {
      global: { plugins: [pinia, router] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    return wrapper;
  }

  it('mientras carga por primera vez no muestra el día anterior y sí el indicador de carga', async () => {
    const espera = diferida<DiaDeAsistencia>();
    const wrapper = await montarConDiaAnterior(espera.promesa);
    await flushPromises();

    expect(wrapper.find('.base-loader').text()).toContain('Cargando asistencia');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.find('input[type="date"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Paterno9');
    expect(wrapper.text()).not.toContain('Dato ajeno');
    expect(wrapper.find('h1').text()).toBe('Asistencia diaria');

    espera.resolver(dia('HOY', false, [alumno('1'), alumno('2')]));
    await flushPromises();

    expect(wrapper.find('.base-loader').exists()).toBe(false);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    expect(wrapper.text()).toContain('Paterno1');
    expect(wrapper.text()).not.toContain('Paterno9');
  });

  it('si la primera carga falla muestra la alerta y no deja visible el día anterior', async () => {
    const wrapper = await montarConDiaAnterior(
      Promise.reject(errorApi(403, 'No tiene una sección asignada como tutor.')),
    );
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain('No tiene una sección asignada');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.find('input[type="date"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Paterno9');
    expect(wrapper.find('h1').text()).toBe('Asistencia diaria');
  });
});

describe('AsistenciaDiariaView: errores de carga', () => {
  it('muestra el mensaje del servidor y ni tabla ni botones', async () => {
    vi.mocked(asistenciaService.consultar).mockRejectedValue(
      errorApi(
        403,
        'No tiene una sección asignada como tutor en el año escolar activo.',
        'SIN_SECCION_TUTOR',
      ),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'inicio', component: { template: '<div />' } },
        { path: '/tutor/asistencia', name: 'tutor-asistencia', component: { template: '<div />' } },
        {
          path: '/tutor/asistencia/reporte',
          name: 'tutor-asistencia-reporte',
          component: { template: '<div />' },
        },
        {
          path: '/tutor/asistencia/justificaciones',
          name: 'tutor-asistencia-justificaciones',
          component: { template: '<div />' },
        },
      ],
    });
    const wrapper = mount(AsistenciaDiariaView, {
      global: { plugins: [pinia, router] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain(
      'No tiene una sección asignada como tutor en el año escolar activo.',
    );
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.findAll('button')).toHaveLength(0);
  });

  it('si falla al cambiar de fecha oculta el día anterior y deja elegir otra fecha', async () => {
    const wrapper = await montar(dia('HOY', false));
    vi.mocked(asistenciaService.consultar).mockRejectedValue(errorApi(400, 'Falló la consulta.'));

    await wrapper.find('input[type="date"]').setValue('2026-10-20');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain('Falló la consulta.');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(wrapper.find('input[type="date"]').exists()).toBe(true);
  });
});
