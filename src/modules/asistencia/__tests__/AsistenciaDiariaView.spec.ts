import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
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
  const promesa = new Promise<T>((res) => {
    resolver = res;
  });
  return { promesa, resolver };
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

  it.each([
    ['sinClases', dia('SIN_CLASES', false)],
    ['futuro', dia('FUTURO', false)],
    ['sinRegistro', dia('PASADO', false)],
  ])('en modo %s no hay insignia', async (_modo, respuesta) => {
    const wrapper = await montar(respuesta);

    expect(textoDeBadge(wrapper)).toBeUndefined();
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
      'Presente: Paterno1 Materno1, Nombre1',
    );
  });

  it('la observación escrita pasa al borrador y admite hasta 500 caracteres', async () => {
    const wrapper = await montar(dia('HOY', false));
    const entrada = wrapper.findAll('tbody tr')[0]!.find('input[type="text"]');

    await entrada.setValue('Llegó con permiso');

    expect(useAsistenciaStore().borrador['1']?.observacion).toBe('Llegó con permiso');
    expect(entrada.attributes('maxlength')).toBe('500');
    expect(entrada.attributes('placeholder')).toBe('Observación opcional...');
    expect(entrada.attributes('aria-label')).toBe('Observación de Paterno1 Materno1, Nombre1');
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

  it('si guardar falla muestra el mensaje del servidor y conserva lo marcado', async () => {
    vi.mocked(asistenciaService.registrarHoy).mockRejectedValue(
      errorApi(409, 'Ya existe el registro de asistencia de hoy.', 'ASISTENCIA_YA_REGISTRADA'),
    );
    const wrapper = await montar(dia('HOY', false));
    await boton(wrapper, 'Marcar todos como Presente')?.trigger('click');

    await boton(wrapper, 'Guardar')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain(
      'Ya existe el registro de asistencia de hoy.',
    );
    expect(casilla(wrapper, 1, 'Presente').element.checked).toBe(true);
    expect(useNotificacionesStore().cola).toHaveLength(0);
    expect(asistenciaService.consultar).toHaveBeenCalledTimes(1);
    expect(boton(wrapper, 'Guardar')?.attributes('disabled')).toBeUndefined();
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
    expect(asistenciaService.consultar).toHaveBeenLastCalledWith('2026-10-29');
    expect(wrapper.find('[role="alert"]').text()).toContain('La lista de alumnos cambió.');
    expect(wrapper.findAll('tbody tr')).toHaveLength(4);
  });
});

describe('AsistenciaDiariaView: registrado y edición', () => {
  it('muestra «Editar registro» y las casillas de hoy bloqueadas', async () => {
    const wrapper = await montar(hoyRegistrado());

    expect(boton(wrapper, 'Editar registro')).toBeDefined();
    expect(boton(wrapper, 'Guardar')).toBeUndefined();
    expect(casilla(wrapper, 1, 'Tardanza').element.checked).toBe(true);
    expect(casilla(wrapper, 1, 'Tardanza').attributes('disabled')).toBeDefined();
    expect(
      wrapper.findAll('tbody tr')[1]!.find<HTMLInputElement>('input[type="text"]').element.value,
    ).toBe('Bus');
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

  it('«Cancelar» descarta lo cambiado y vuelve a «Registrado»', async () => {
    const wrapper = await montar(hoyRegistrado());
    await boton(wrapper, 'Editar registro')?.trigger('click');
    await casilla(wrapper, 0, 'Inasistencia').setValue(true);

    await boton(wrapper, 'Cancelar')?.trigger('click');

    expect(textoDeBadge(wrapper)).toBe('Registrado');
    expect(casilla(wrapper, 0, 'Presente').element.checked).toBe(true);
    expect(casilla(wrapper, 0, 'Inasistencia').element.checked).toBe(false);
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
  it('las casillas y observaciones están deshabilitadas y no hay botones de acción', async () => {
    const wrapper = await montar(
      dia('PASADO', true, [alumno('1', { estado: 'AUSENTE', observacion: 'Enfermo' })]),
    );

    expect(casilla(wrapper, 0, 'Inasistencia').element.checked).toBe(true);
    for (const estado of ['Presente', 'Tardanza', 'Inasistencia']) {
      expect(casilla(wrapper, 0, estado).attributes('disabled')).toBeDefined();
    }
    const observacion = wrapper.find<HTMLInputElement>('tbody input[type="text"]');
    expect(observacion.attributes('disabled')).toBeDefined();
    expect(observacion.element.value).toBe('Enfermo');
    expect(wrapper.findAll('button')).toHaveLength(0);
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

  it('mientras carga, el selector y los botones quedan deshabilitados', async () => {
    const wrapper = await montar(dia('HOY', false));
    const espera = diferida<DiaDeAsistencia>();
    vi.mocked(asistenciaService.consultar).mockReturnValue(espera.promesa);

    await wrapper.find('input[type="date"]').setValue('2026-10-28');

    expect(wrapper.find<HTMLInputElement>('input[type="date"]').element.disabled).toBe(true);
    expect(boton(wrapper, 'Marcar todos como Presente')?.attributes('disabled')).toBeDefined();

    espera.resolver({ ...dia('PASADO', true), fecha: '2026-10-28' });
    await flushPromises();
  });

  it('muestra la sección como un dato de solo lectura', async () => {
    const wrapper = await montar(dia('HOY', false));

    expect(wrapper.text()).toContain('Sección: 3ro de Secundaria A');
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
    expect(filas[0]!.findAll('td')[1]!.text()).toContain('Paterno1 Materno1, Nombre1');
    expect(filas[0]!.findAll('td')[1]!.text()).toContain('DNI: 12345671');
    expect(filas[1]!.findAll('td')[1]!.text()).toContain('Paterno2, Ana María');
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
      routes: [{ path: '/', name: 'inicio', component: { template: '<div />' } }],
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

    expect(wrapper.find('[role="status"]').text()).toContain('Cargando asistencia');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.find('input[type="date"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('Paterno9');
    expect(wrapper.text()).not.toContain('Dato ajeno');
    expect(wrapper.find('h1').text()).toBe('Asistencia diaria');

    espera.resolver(dia('HOY', false, [alumno('1'), alumno('2')]));
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(false);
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
        'TUTOR_SIN_SECCION',
      ),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'inicio', component: { template: '<div />' } }],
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
