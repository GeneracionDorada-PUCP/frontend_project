import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import {
  ID_PERIODO_ANIO,
  type PeriodoDelReporte,
  type ReporteDeAsistencia,
  type ResumenAlumno,
} from '@/modules/asistencia/types/Asistencia';
import ReporteAsistenciaView from '@/modules/asistencia/views/ReporteAsistenciaView.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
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

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>((res) => {
    resolver = res;
  });
  return { promesa, resolver };
}

const PERIODOS: PeriodoDelReporte[] = [
  { id: 'p1', orden: 1, inicio: '2026-03-01', fin: '2026-04-30', seleccionable: true },
  { id: 'p2', orden: 2, inicio: '2026-05-01', fin: '2026-06-28', seleccionable: true },
  { id: 'p4', orden: 4, inicio: '2026-09-01', fin: '2026-12-18', seleccionable: true },
  { id: 'p5', orden: 5, inicio: '2026-12-21', fin: '2027-01-30', seleccionable: false },
];

function alumno(id: string, parcial: Partial<ResumenAlumno> = {}): ResumenAlumno {
  return {
    matriculaId: id,
    nombres: `Nombre${id}`,
    apellidoPaterno: `Paterno${id}`,
    apellidoMaterno: `Materno${id}`,
    dni: `1234567${id}`,
    presentes: 4,
    tardanzas: 0,
    inasistencias: 1,
    diasConRegistro: 5,
    porcentajeAsistencia: 80,
    incidencias: 1,
    justificadas: 0,
    inasistenciasJustificadas: 0,
    tardanzasJustificadas: 0,
    ...parcial,
  };
}

function reporte(parcial: Partial<ReporteDeAsistencia> = {}): ReporteDeAsistencia {
  return {
    seccion: { id: 's1', nombre: 'A', grado: '3ro de Secundaria' },
    periodos: PERIODOS,
    periodo: PERIODOS[2]!,
    fechaCorte: '2026-10-29',
    resumen: {
      totalInasistencias: 2,
      inasistenciasSinJustificar: 2,
      totalTardanzas: 1,
      tardanzasSinJustificar: 1,
      incidencias: 3,
      justificadas: 0,
      porcentajeJustificadas: 0,
    },
    alumnos: [
      alumno('1', { porcentajeAsistencia: 88.9, incidencias: 3, justificadas: 1 }),
      alumno('2', {
        presentes: 5,
        inasistencias: 0,
        porcentajeAsistencia: 100,
        incidencias: 0,
      }),
      alumno('3', {
        diasConRegistro: 0,
        porcentajeAsistencia: null,
        incidencias: 0,
        presentes: 0,
        inasistencias: 0,
      }),
    ],
    ...parcial,
  };
}

const montados: VueWrapper[] = [];
let router: Router;

async function montar(respuesta: ReporteDeAsistencia | Promise<ReporteDeAsistencia>) {
  vi.mocked(asistenciaService.obtenerReporte).mockReturnValue(Promise.resolve(respuesta));
  const pinia = createPinia();
  setActivePinia(pinia);
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/tutor/asistencia', name: 'tutor-asistencia', component: { template: '<div />' } },
      {
        path: '/tutor/asistencia/reporte',
        name: 'tutor-asistencia-reporte',
        component: ReporteAsistenciaView,
      },
      {
        path: '/tutor/asistencia/justificaciones',
        name: 'tutor-asistencia-justificaciones',
        component: { template: '<div />' },
      },
    ],
  });
  await router.push({ name: 'tutor-asistencia-reporte' });
  const wrapper = mount(ReporteAsistenciaView, {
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

function filas(wrapper: VueWrapper) {
  return wrapper.findAll('tbody tr');
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('ReporteAsistenciaView: encabezado y filtros', () => {
  it('muestra el título, la insignia de solo lectura y no tiene acciones por alumno', async () => {
    const wrapper = await montar(reporte());

    expect(wrapper.text()).toContain('Reporte de Inasistencias y Tardanzas');
    expect(wrapper.text()).toContain('Vista de solo lectura');
    expect(wrapper.find('.base-badge-estado--info').text()).toBe('Vista de solo lectura');
    expect(wrapper.text()).not.toContain('Acciones');
    expect(wrapper.text()).not.toContain('Ver incidencias');
  });

  it('al montar pide el reporte por defecto', async () => {
    await montar(reporte());

    expect(asistenciaService.obtenerReporte).toHaveBeenCalledWith(undefined);
  });

  it('muestra la sección fija con su etiqueta, como un campo igual al del periodo', async () => {
    const wrapper = await montar(reporte());
    const campo = wrapper.find('.campo-seccion');

    expect(campo.find('.campo-seccion__etiqueta').text()).toBe('Sección');
    expect(campo.find('.campo-seccion__valor').text()).toBe('3ro de Secundaria A');
    expect(wrapper.find('[aria-label="Opciones del reporte"]').text()).not.toContain('Sección:');
  });

  it('muestra el periodo en curso elegido', async () => {
    const wrapper = await montar(reporte());

    expect(wrapper.text()).toContain('3ro de Secundaria A');
    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe('p4');
  });

  it('el desplegable ofrece «Todo el año» primero y los bimestres futuros deshabilitados', async () => {
    const wrapper = await montar(reporte());

    expect(wrapper.findComponent(BaseSelect).props('opciones')).toEqual([
      { valor: ID_PERIODO_ANIO, etiqueta: 'Todo el año 2026', deshabilitado: false },
      { valor: 'p1', etiqueta: 'Bimestre I - 2026', deshabilitado: false },
      { valor: 'p2', etiqueta: 'Bimestre II - 2026', deshabilitado: false },
      { valor: 'p4', etiqueta: 'Bimestre IV - 2026', deshabilitado: false },
      { valor: 'p5', etiqueta: 'Bimestre V - 2026', deshabilitado: true },
    ]);
  });

  it('con «Todo el año» elegido, el desplegable lo muestra seleccionado', async () => {
    const wrapper = await montar(
      reporte({
        periodo: {
          id: ID_PERIODO_ANIO,
          orden: 0,
          inicio: '2026-03-01',
          fin: '2026-12-18',
          seleccionable: true,
        },
      }),
    );

    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe(ID_PERIODO_ANIO);
  });

  it('cambiar de periodo pide ese periodo y muestra la carga mientras llega', async () => {
    const wrapper = await montar(reporte());
    const pendiente = diferida<ReporteDeAsistencia>();
    vi.mocked(asistenciaService.obtenerReporte).mockReturnValueOnce(pendiente.promesa);

    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'p2');
    await flushPromises();

    expect(asistenciaService.obtenerReporte).toHaveBeenLastCalledWith('p2');
    expect(wrapper.text()).toContain('Cargando reporte…');
    expect(wrapper.find('.base-loader--normal').exists()).toBe(true);
    expect(wrapper.find('.base-loader--compacto').exists()).toBe(false);
    expect(wrapper.find('.reporte__contenido').exists()).toBe(false);
    expect(wrapper.findComponent(BaseSelect).exists()).toBe(true);
    pendiente.resolver(reporte({ periodo: PERIODOS[1]! }));
    await flushPromises();
    expect(wrapper.text()).not.toContain('Cargando reporte…');
    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe('p2');
  });
});

describe('ReporteAsistenciaView: elección de periodo', () => {
  it('volver a elegir el periodo mostrado mientras llega otro lo pide de nuevo y gana el último elegido', async () => {
    const wrapper = await montar(reporte());
    const primera = diferida<ReporteDeAsistencia>();
    const segunda = diferida<ReporteDeAsistencia>();
    vi.mocked(asistenciaService.obtenerReporte)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);

    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'p1');
    await flushPromises();
    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe('p1');
    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'p4');
    await flushPromises();
    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe('p4');
    segunda.resolver(reporte({ periodo: PERIODOS[2]! }));
    await flushPromises();
    primera.resolver(reporte({ periodo: PERIODOS[0]! }));
    await flushPromises();

    expect(asistenciaService.obtenerReporte).toHaveBeenCalledTimes(3);
    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe('p4');
  });

  it('«Todo el año» queda deshabilitado mientras ningún bimestre haya empezado', async () => {
    const futuros = [{ ...PERIODOS[3]! }];
    const wrapper = await montar(
      reporte({ periodos: futuros, periodo: null, fechaCorte: null, alumnos: [] }),
    );

    expect(wrapper.findComponent(BaseSelect).props('opciones')).toEqual([
      { valor: ID_PERIODO_ANIO, etiqueta: 'Todo el año 2026', deshabilitado: true },
      { valor: 'p5', etiqueta: 'Bimestre V - 2026', deshabilitado: true },
    ]);
  });

  it('si el año no tiene periodos, el desplegable no ofrece nada', async () => {
    const wrapper = await montar(
      reporte({ periodos: [], periodo: null, fechaCorte: null, alumnos: [] }),
    );

    expect(wrapper.findComponent(BaseSelect).props('opciones')).toEqual([]);
  });
});

describe('ReporteAsistenciaView: reintentar', () => {
  it('si falla la primera carga ofrece «Reintentar» y al pulsarlo vuelve a pedir el reporte', async () => {
    vi.mocked(asistenciaService.obtenerReporte).mockRejectedValueOnce(
      errorApi(500, 'Error interno.'),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const wrapper = mount(ReporteAsistenciaView, {
      global: { plugins: [pinia, router] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(reporte());

    await boton(wrapper, 'Reintentar')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.obtenerReporte).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(filas(wrapper)).toHaveLength(3);
    expect(boton(wrapper, 'Reintentar')).toBeUndefined();
  });

  it('tras fallar un cambio de periodo, «Reintentar» pide ese periodo y «Exportar» queda deshabilitado', async () => {
    const wrapper = await montar(reporte());
    vi.mocked(asistenciaService.obtenerReporte).mockRejectedValueOnce(
      errorApi(500, 'Error interno.'),
    );
    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'p2');
    await flushPromises();
    expect(boton(wrapper, 'Exportar a Excel')?.attributes('disabled')).toBeDefined();
    vi.mocked(asistenciaService.obtenerReporte).mockResolvedValueOnce(
      reporte({ periodo: PERIODOS[1]! }),
    );

    await boton(wrapper, 'Reintentar')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.obtenerReporte).toHaveBeenLastCalledWith('p2');
    expect(wrapper.findComponent(BaseSelect).props('modelValue')).toBe('p2');
    expect(boton(wrapper, 'Exportar a Excel')?.attributes('disabled')).toBeUndefined();
  });
});

describe('ReporteAsistenciaView: tarjetas y tabla', () => {
  it('las tarjetas muestran inasistencias, tardanzas y el porcentaje de justificadas', async () => {
    const wrapper = await montar(reporte());
    const tarjetas = wrapper.find('[aria-label="Resumen del reporte"]').text();

    expect(tarjetas).toContain('Total inasistencias');
    expect(tarjetas).toContain('2 sin justificar');
    expect(tarjetas).toContain('Total tardanzas');
    expect(tarjetas).toContain('1 sin justificar');
    expect(tarjetas).toContain('% justificadas');
    expect(tarjetas).toContain('0%');
    expect(tarjetas).toContain('0 de 3 registros');
  });

  it('sin incidencias el porcentaje de justificadas es un guion', async () => {
    const wrapper = await montar(
      reporte({
        resumen: {
          totalInasistencias: 0,
          inasistenciasSinJustificar: 0,
          totalTardanzas: 0,
          tardanzasSinJustificar: 0,
          incidencias: 0,
          justificadas: 0,
          porcentajeJustificadas: null,
        },
      }),
    );

    expect(wrapper.find('[aria-label="Resumen del reporte"]').text()).toContain('—');
  });

  it('la tabla lista a todos los alumnos con sus totales, % y justificadas', async () => {
    const wrapper = await montar(reporte());

    expect(filas(wrapper)).toHaveLength(3);
    expect(wrapper.text()).toContain('Mostrando 3 estudiantes');
    const primera = filas(wrapper)[0]!.text();
    expect(primera).toContain('Nombre1 Paterno1 Materno1');
    expect(primera).toContain('12345671');
    expect(primera).toContain('88.9%');
    expect(primera).toContain('1/3');
    const segunda = filas(wrapper)[1]!.text();
    expect(segunda).toContain('100%');
    expect(segunda).toContain('—');
  });

  it('un alumno sin registros muestra guion en el porcentaje y en justificadas', async () => {
    const wrapper = await montar(reporte());
    const celdas = filas(wrapper)[2]!
      .findAll('td')
      .map((celda) => celda.text());

    expect(celdas.slice(-2)).toEqual(['—', '—']);
  });

  it('con un solo alumno dice «estudiante» en singular', async () => {
    const wrapper = await montar(reporte({ alumnos: [alumno('1')] }));

    expect(wrapper.text()).toContain('Mostrando 1 estudiante');
    expect(wrapper.text()).not.toContain('1 estudiantes');
  });

  it('el pie muestra la sección y la fecha de corte', async () => {
    const wrapper = await montar(reporte());

    expect(wrapper.text()).toContain('Sección: 3ro de Secundaria A');
    expect(wrapper.text()).toContain('Datos actualizados al 29 de octubre de 2026');
  });
});

describe('ReporteAsistenciaView: estados', () => {
  it('sin periodos que hayan empezado dice que aún no hay datos y no permite exportar', async () => {
    const wrapper = await montar(reporte({ periodo: null, fechaCorte: null, alumnos: [] }));

    expect(wrapper.text()).toContain('Aún no hay periodos con datos');
    expect(filas(wrapper)).toHaveLength(0);
    expect(boton(wrapper, 'Exportar a Excel')?.attributes('disabled')).toBeDefined();
  });

  it('una sección sin alumnos muestra el estado vacío', async () => {
    const wrapper = await montar(reporte({ alumnos: [] }));

    expect(wrapper.text()).toContain('La sección no tiene alumnos con matrícula confirmada.');
    expect(filas(wrapper)).toHaveLength(0);
    expect(boton(wrapper, 'Exportar a Excel')?.attributes('disabled')).toBeDefined();
  });

  it('sin sección de tutor muestra la alerta del servidor y ninguna tabla', async () => {
    vi.mocked(asistenciaService.obtenerReporte).mockRejectedValue(
      errorApi(
        403,
        'No tiene una sección asignada como tutor en el año escolar activo.',
        'SIN_SECCION_TUTOR',
      ),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const wrapper = mount(ReporteAsistenciaView, {
      global: { plugins: [pinia, router] },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.find('[role="alert"]').text()).toContain(
      'No tiene una sección asignada como tutor',
    );
    expect(filas(wrapper)).toHaveLength(0);
    expect(wrapper.findComponent(BaseSelect).exists()).toBe(false);
  });

  it('un error de carga con un reporte anterior en la tienda no lo muestra como vigente', async () => {
    const wrapper = await montar(reporte());
    vi.mocked(asistenciaService.obtenerReporte).mockRejectedValueOnce(
      errorApi(500, 'Error interno.'),
    );

    wrapper.findComponent(BaseSelect).vm.$emit('update:modelValue', 'p2');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(filas(wrapper)).toHaveLength(0);
  });
});

describe('ReporteAsistenciaView: exportar a Excel', () => {
  function prepararDescarga() {
    const crear = vi.fn<() => string>(() => 'blob:reporte');
    const revocar = vi.fn<() => void>();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: crear, revokeObjectURL: revocar }));
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    return { crear, clic };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('descarga el archivo con el nombre del servidor y avisa que se exportó', async () => {
    const { crear, clic } = prepararDescarga();
    vi.mocked(asistenciaService.exportarReporte).mockResolvedValue({
      blob: new Blob(['x']),
      nombreArchivo: 'reporte-asistencia-3ro-a-bimestre-4.xlsx',
    });
    const wrapper = await montar(reporte());

    await boton(wrapper, 'Exportar a Excel')?.trigger('click');
    await flushPromises();

    expect(asistenciaService.exportarReporte).toHaveBeenCalledWith('p4');
    expect(crear).toHaveBeenCalledTimes(1);
    expect(clic).toHaveBeenCalledTimes(1);
    expect(useNotificacionesStore().cola.map((n) => [n.tipo, n.mensaje])).toEqual([
      ['exito', 'Reporte exportado correctamente'],
    ]);
  });

  it('mientras exporta, el botón queda deshabilitado', async () => {
    prepararDescarga();
    const pendiente = diferida<{ blob: Blob; nombreArchivo: string }>();
    vi.mocked(asistenciaService.exportarReporte).mockReturnValue(pendiente.promesa);
    const wrapper = await montar(reporte());

    await boton(wrapper, 'Exportar a Excel')?.trigger('click');

    expect(boton(wrapper, 'Exportar a Excel')?.attributes('disabled')).toBeDefined();
    pendiente.resolver({ blob: new Blob(['x']), nombreArchivo: 'r.xlsx' });
    await flushPromises();
    expect(boton(wrapper, 'Exportar a Excel')?.attributes('disabled')).toBeUndefined();
  });

  it('si la exportación falla, muestra el error y no avisa éxito', async () => {
    prepararDescarga();
    vi.mocked(asistenciaService.exportarReporte).mockRejectedValue(errorApi(500, 'Error interno.'));
    const wrapper = await montar(reporte());

    await boton(wrapper, 'Exportar a Excel')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);
    expect(useNotificacionesStore().cola).toEqual([]);
  });
});

describe('ReporteAsistenciaView: pestañas', () => {
  it('muestra las dos pestañas con «Reporte» marcada', async () => {
    const wrapper = await montar(reporte());
    const pestanas = wrapper.find('nav[aria-label="Secciones de asistencia"]');

    expect(pestanas.text()).toContain('Registro diario');
    expect(pestanas.text()).toContain('Reporte');
    expect(pestanas.find('[aria-current="page"]').text()).toBe('Reporte');
  });

  it('«Registro diario» lleva a la pantalla del día', async () => {
    const wrapper = await montar(reporte());

    await wrapper
      .find('nav[aria-label="Secciones de asistencia"]')
      .findAll('a')[0]!
      .trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('tutor-asistencia');
  });
});
