import { DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import type { IncidenciaJustificable } from '@/modules/asistencia/types/Asistencia';
import JustificacionesView from '@/modules/asistencia/views/JustificacionesView.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useNotificacionesStore } from '@/shared/stores/useNotificacionesStore';

vi.mock('@/modules/asistencia/services/asistenciaService');

const configuracionAxios = { headers: {} } as InternalAxiosRequestConfig;

function errorApi(status: number, mensaje: string) {
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, configuracionAxios, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracionAxios,
    data: { statusCode: status, message: mensaje },
  });
}

function diferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>((res) => {
    resolver = res;
  });
  return { promesa, resolver };
}

function incidencia(
  id: string,
  fecha: string,
  estado: IncidenciaJustificable['estado'] = 'AUSENTE',
  justificada = false,
): IncidenciaJustificable {
  return {
    registroAsistenciaId: id,
    fecha,
    estado,
    matriculaId: `m-${id}`,
    nombres: `Nombre${id}`,
    apellidoPaterno: 'Perez',
    apellidoMaterno: null,
    dni: `0000000${id}`,
    justificacion: justificada
      ? {
          id: `j-${id}`,
          motivo: 'ENFERMEDAD',
          fecha: '2026-11-18',
          justificadaPor: 'Tutor',
          fechaModificacion: '2026-11-18',
        }
      : null,
  };
}

const LISTA = [
  incidencia('1', '2026-11-18', 'AUSENTE'),
  incidencia('2', '2026-11-17', 'TARDANZA'),
  incidencia('3', '2026-11-10', 'AUSENTE', true),
  incidencia('4', '2026-10-30', 'TARDANZA', true),
];

const montados: VueWrapper[] = [];

async function montar(lista: IncidenciaJustificable[] = LISTA) {
  vi.mocked(asistenciaService.listarIncidencias).mockResolvedValue(lista);
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'inicio', component: { template: '<div />' } },
      { path: '/a', name: 'tutor-asistencia', component: { template: '<div />' } },
      { path: '/b', name: 'tutor-asistencia-reporte', component: { template: '<div />' } },
      { path: '/c', name: 'tutor-asistencia-justificaciones', component: { template: '<div />' } },
    ],
  });
  await router.push('/c');
  const wrapper = mount(JustificacionesView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

const filas = (w: VueWrapper) => w.findAll('tbody tr');

function boton(w: VueWrapper, texto: string) {
  return w.findAll('button').find((b) => b.text().includes(texto));
}

/** Elige una opción de uno de los selectores de los filtros, por la etiqueta del campo. */
async function elegir(w: VueWrapper, etiqueta: string, valor: string) {
  const select = w.findAllComponents(BaseSelect).find((c) => c.props('etiqueta') === etiqueta);
  select?.vm.$emit('update:modelValue', valor);
  await flushPromises();
}

async function escribirFecha(w: VueWrapper, etiqueta: string, valor: string) {
  const campo = w.findAll('.base-campo').find((c) => c.text().includes(etiqueta));
  await campo?.find('input').setValue(valor);
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
});

describe('JustificacionesView', () => {
  it('la primera carga muestra el loader estándar y después la tabla', async () => {
    const lista = diferida<IncidenciaJustificable[]>();
    vi.mocked(asistenciaService.listarIncidencias).mockReturnValue(lista.promesa);
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'inicio', component: { template: '<div />' } }],
    });
    const wrapper = mount(JustificacionesView, {
      global: { plugins: [pinia, router], stubs: { PestanasAsistencia: true } },
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.find('[role="status"]').text()).toContain('Cargando incidencias…');

    lista.resolver(LISTA);
    await flushPromises();

    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(filas(wrapper)).toHaveLength(4);
  });

  it('el resumen cuenta las incidencias y las que faltan por justificar', async () => {
    const w = await montar();

    expect(w.text()).toContain('4 incidencias');
    expect(w.text()).toContain('2 sin justificar');
  });

  it('el rango de fechas filtra la tabla y el resumen sigue lo que se ve', async () => {
    const w = await montar();

    await escribirFecha(w, 'Desde', '2026-11-10');
    await escribirFecha(w, 'Hasta', '2026-11-17');

    expect(filas(w)).toHaveLength(2);
    expect(w.text()).toContain('2 incidencias');
  });

  it('filtra por tipo de incidencia y por justificación', async () => {
    const w = await montar();

    await elegir(w, 'Incidencia', 'TARDANZA');
    expect(filas(w)).toHaveLength(2);

    await elegir(w, 'Justificación', 'SIN_JUSTIFICAR');
    expect(filas(w)).toHaveLength(1);
  });

  it('un rango invertido lo avisa y no muestra filas', async () => {
    const w = await montar();

    await escribirFecha(w, 'Desde', '2026-11-18');
    await escribirFecha(w, 'Hasta', '2026-11-01');

    expect(w.text()).toContain('«Desde» no puede ser posterior a «Hasta»');
    expect(filas(w)).toHaveLength(0);
  });

  it('sin resultados por los filtros dice que ninguna incidencia los cumple', async () => {
    const w = await montar();

    await elegir(w, 'Justificación', 'JUSTIFICADAS');
    await elegir(w, 'Incidencia', 'AUSENTE');
    await escribirFecha(w, 'Desde', '2026-11-11');

    expect(w.text()).toContain('No hay incidencias para los filtros elegidos');
  });

  it('sin incidencias registradas lo dice', async () => {
    const w = await montar([]);

    expect(w.text()).toContain('No hay inasistencias ni tardanzas registradas');
  });

  it('«Limpiar filtros» está deshabilitado sin filtros y los restablece', async () => {
    const w = await montar();
    expect(boton(w, 'Limpiar filtros')?.attributes('disabled')).toBeDefined();

    await elegir(w, 'Incidencia', 'AUSENTE');
    expect(filas(w)).toHaveLength(2);

    await boton(w, 'Limpiar filtros')?.trigger('click');
    await flushPromises();

    expect(filas(w)).toHaveLength(4);
  });

  it('«Actualizar» vuelve a pedir la lista y conserva los filtros', async () => {
    const w = await montar();
    await elegir(w, 'Incidencia', 'TARDANZA');
    const nueva = diferida<IncidenciaJustificable[]>();
    vi.mocked(asistenciaService.listarIncidencias).mockReturnValue(nueva.promesa);

    await boton(w, 'Actualizar')?.trigger('click');
    await flushPromises();
    expect(w.find('[role="status"]').text()).toContain('Actualizando incidencias…');

    nueva.resolver([...LISTA, incidencia('5', '2026-11-18', 'TARDANZA')]);
    await flushPromises();

    expect(asistenciaService.listarIncidencias).toHaveBeenCalledTimes(2);
    expect(filas(w)).toHaveLength(3);
  });

  it('un error al cargar se muestra en una alerta', async () => {
    vi.mocked(asistenciaService.listarIncidencias).mockRejectedValue(
      errorApi(409, 'No se pudo leer las incidencias'),
    );
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', name: 'inicio', component: { template: '<div />' } }],
    });
    const wrapper = mount(JustificacionesView, {
      global: { plugins: [pinia, router], stubs: { PestanasAsistencia: true } },
    });
    montados.push(wrapper);
    await flushPromises();

    expect(wrapper.text()).toContain('No se pudo leer las incidencias');
  });

  it('pagina la lista de 10 en 10', async () => {
    const muchas = Array.from({ length: 12 }, (_, i) => incidencia(String(i + 1), '2026-11-18'));
    const w = await montar(muchas);

    expect(filas(w)).toHaveLength(10);
    expect(w.text()).toContain('de 12');
    const siguiente = w.findAll('button').find((b) => b.text().includes('Siguiente'));
    await siguiente?.trigger('click');
    expect(filas(w)).toHaveLength(2);
  });

  it('al filtrar vuelve a la primera página', async () => {
    const muchas = Array.from({ length: 12 }, (_, i) =>
      incidencia(String(i + 1), '2026-11-18', i < 11 ? 'AUSENTE' : 'TARDANZA'),
    );
    const w = await montar(muchas);
    const siguiente = w.findAll('button').find((b) => b.text().includes('Siguiente'));
    await siguiente?.trigger('click');

    await elegir(w, 'Incidencia', 'AUSENTE');

    expect(filas(w)).toHaveLength(10);
  });

  it('justificar guarda, avisa y deja la fila justificada sin volver a pedir la lista', async () => {
    vi.mocked(asistenciaService.justificar).mockResolvedValue(
      incidencia('1', '2026-11-18', 'AUSENTE', true),
    );
    const w = await montar();

    await boton(w, 'Justificar')?.trigger('click');
    await flushPromises();
    const motivo = w.findAllComponents(BaseSelect).find((c) => c.props('etiqueta') === 'Motivo');
    motivo?.vm.$emit('update:modelValue', 'ENFERMEDAD');
    await flushPromises();
    await new DOMWrapper(document.body)
      .findAll('button')
      .find((b) => b.text().includes('Guardar justificación'))
      ?.trigger('click');
    await flushPromises();

    expect(asistenciaService.justificar).toHaveBeenCalledWith('1', 'ENFERMEDAD');
    expect(useNotificacionesStore().cola[0]?.mensaje).toContain('justificada');
    expect(w.text()).toContain('1 sin justificar');
    expect(asistenciaService.listarIncidencias).toHaveBeenCalledTimes(1);
  });

  describe('JustificacionesView: avisos según el tipo de incidencia', () => {
    async function guardarMotivo(w: VueWrapper) {
      const motivo = w.findAllComponents(BaseSelect).find((c) => c.props('etiqueta') === 'Motivo');
      motivo?.vm.$emit('update:modelValue', 'ENFERMEDAD');
      await flushPromises();
      await new DOMWrapper(document.body)
        .findAll('button')
        .find((b) => b.text().includes('Guardar justificación'))
        ?.trigger('click');
      await flushPromises();
    }
    const mensajes = () => useNotificacionesStore().cola.map((a) => [a.tipo, a.mensaje]);

    it('justificar una inasistencia avisa «Inasistencia justificada»', async () => {
      vi.mocked(asistenciaService.justificar).mockResolvedValue(
        incidencia('1', '2026-11-18', 'AUSENTE', true),
      );
      const w = await montar();

      await w
        .findAll('button')
        .find((b) => b.text().includes('Justificar'))
        ?.trigger('click');
      await flushPromises();
      await guardarMotivo(w);

      expect(mensajes()).toEqual([['exito', 'Inasistencia justificada correctamente']]);
    });

    it('justificar una tardanza avisa «Tardanza justificada», no «Inasistencia»', async () => {
      vi.mocked(asistenciaService.justificar).mockResolvedValue(
        incidencia('2', '2026-11-17', 'TARDANZA', true),
      );
      const w = await montar();

      const botones = w.findAll('tbody tr')[1]!.findAll('button');
      await botones[0]!.trigger('click');
      await flushPromises();
      expect(document.body.textContent).toContain('Justificar tardanza');
      await guardarMotivo(w);

      expect(mensajes()).toEqual([['exito', 'Tardanza justificada correctamente']]);
    });

    it('editar la justificación nombra el tipo de incidencia', async () => {
      vi.mocked(asistenciaService.editarJustificacion).mockResolvedValue(
        incidencia('4', '2026-10-30', 'TARDANZA', true),
      );
      const w = await montar();

      const botones = w.findAll('tbody tr')[3]!.findAll('button');
      await botones[0]!.trigger('click');
      await flushPromises();
      await guardarMotivo(w);

      expect(mensajes()).toEqual([
        ['exito', 'Justificación de la tardanza actualizada correctamente'],
      ]);
    });

    it('si falla al guardar, lo avisa con un aviso de error visible sobre la ventana', async () => {
      vi.mocked(asistenciaService.justificar).mockRejectedValue(
        errorApi(409, 'No se pudo guardar'),
      );
      const w = await montar();

      await w
        .findAll('button')
        .find((b) => b.text().includes('Justificar'))
        ?.trigger('click');
      await flushPromises();
      await guardarMotivo(w);

      expect(mensajes().map(([tipo]) => tipo)).toEqual(['error']);
    });
  });
});
