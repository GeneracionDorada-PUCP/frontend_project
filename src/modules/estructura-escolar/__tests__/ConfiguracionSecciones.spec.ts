import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rutasAcademicoPrivadas } from '@/modules/academico/rutas';
import { configurarPermisos } from '@/shared/composables/usePermisos';
import { useSeccionesStore } from '../stores/seccionesStore';
import FormularioSeccion from '../components/FormularioSeccion.vue';
import {
  ANIO_ACTIVO,
  ANIO_FUTURO,
  GRADO_UNO,
  GRADO_DOS,
  DOCENTE,
  errorHttp,
  instalarApiSecciones,
} from './fixtures/seccionesHttp';

let api: ReturnType<typeof instalarApiSecciones>;
const montados: VueWrapper[] = [];
beforeEach(() => {
  vi.restoreAllMocks();
  configurarPermisos({ obtenerRoles: () => ['Director'] });
  api = instalarApiSecciones();
});
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});
async function abrir(
  nombre = 'director-configuracion-secciones',
  query: Record<string, string> = { anio: ANIO_ACTIVO },
) {
  const pinia = createPinia();
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/inicio',
        name: 'inicio',
        component: { template: '<div />' },
      },
      { path: '/', children: rutasAcademicoPrivadas },
    ],
  });
  await router.push({ name: nombre, query });
  const wrapper = mount(RouterView, {
    global: { plugins: [pinia, router], stubs: { teleport: true } },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router, store: useSeccionesStore(pinia) };
}
function boton(wrapper: Pick<VueWrapper, 'findAll'>, texto: string) {
  const encontrado = wrapper.findAll('button').find((b) => b.text() === texto);
  if (!encontrado) {
    throw new Error(`No se encontró ${texto}`);
  }
  return encontrado;
}
async function agregar(wrapper: VueWrapper) {
  await wrapper.get('[aria-label="Agregar sección a 1.º de Secundaria"]').trigger('click');
  await flushPromises();
  return wrapper.getComponent(FormularioSeccion);
}
async function completar(form: Pick<VueWrapper, 'get'>, nombre = 'B', aforo = '25') {
  await form.get('input[type="text"]').setValue(nombre);
  await form.get('input[type="number"]').setValue(aforo);
}
async function elegirAnio(wrapper: VueWrapper, anio: string) {
  await wrapper.get('[role="combobox"]').trigger('click');
  await wrapper
    .findAll('[role="option"]')
    .find((o) => o.text().startsWith(anio))!
    .trigger('click');
  await flushPromises();
}

describe('CF-H07: integración HTTP aislada', () => {
  it('consulta por año, muestra totales reales y crea una sección que sigue disponible tras recargar', async () => {
    const { wrapper, store } = await abrir();
    expect(api.get).toHaveBeenCalledWith('/seccion-grado-anio', {
      params: { anioEscolarId: ANIO_ACTIVO },
    });
    expect(
      wrapper
        .get('[aria-label="Resumen del año escolar"]')
        .findAll('strong')
        .map((n) => n.text()),
    ).toEqual(['2', '1', '30']);
    const form = await agregar(wrapper);
    await completar(form);
    await form.get('form').trigger('submit');
    await flushPromises();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/seccion-grado-anio', {
      nombre: 'B',
      aforo: 25,
      gradoId: GRADO_UNO,
      anioEscolarId: ANIO_ACTIVO,
      tutorDocenteId: null,
    });
    expect(wrapper.findComponent(FormularioSeccion).exists()).toBe(false);
    expect(store.totalCapacidad).toBe(55);
    expect(store.grupos.find((g) => g.grado.id === GRADO_UNO)?.capacidad).toBe(55);
    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();
    expect(store.secciones.map((s) => s.nombre)).toEqual(['A', 'B']);
    expect(wrapper.findAll('[data-seccion-id]')).toHaveLength(2);
    expect(api.put).not.toHaveBeenCalled();
    expect(api.eliminar).not.toHaveBeenCalled();
  });

  it('edita nombre y aforo del mismo registro sin enviar grado, año ni un tutor sin cambios', async () => {
    const { wrapper, store } = await abrir();
    await wrapper.get('[aria-label="Ver secciones de 1.º de Secundaria"]').trigger('click');
    await wrapper.get('[aria-label="Editar sección A de 1.º de Secundaria"]').trigger('click');
    await flushPromises();
    const form = wrapper.getComponent(FormularioSeccion);
    // Al editar no se elige el grado: quedan el tutor y el aula base.
    expect(form.findAll('[role="combobox"]')).toHaveLength(2);
    expect(form.get('input[type="text"]').element).toHaveProperty('value', 'A');
    const id = store.secciones[0]!.id;
    await completar(form, 'C', '40');
    await form.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`/seccion-grado-anio/${id}`, {
      nombre: 'C',
      aforo: 40,
    });
    expect(store.totalCapacidad).toBe(40);
    expect(store.secciones[0]).toMatchObject({
      id,
      gradoId: GRADO_UNO,
      anioEscolarId: ANIO_ACTIVO,
      nombre: 'C',
    });
    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();
    expect(store.secciones[0]?.nombre).toBe('C');
  });

  it.each(['0', '-1', '1.5', ''])('rechaza aforo %s antes de llamar a la API', async (aforo) => {
    const { wrapper } = await abrir();
    const form = await agregar(wrapper);
    await completar(form, 'B', aforo);
    await form.get('form').trigger('submit');
    expect(form.text()).toContain('El aforo debe ser un número entero mayor a cero.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rechaza nombre vacío y duplicado con diferencias de espacios o mayúsculas', async () => {
    const { wrapper } = await abrir();
    const form = await agregar(wrapper);
    await completar(form, '  ', '20');
    await form.get('form').trigger('submit');
    expect(form.text()).toContain('Ingrese el nombre');
    await completar(form, ' a ', '20');
    await form.get('form').trigger('submit');
    expect(form.text()).toContain('Ya existe una sección');
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([400, 401, 403, 404, 409])(
    'conserva los datos y el modal si la API devuelve %s',
    async (status) => {
      const { wrapper } = await abrir();
      const form = await agregar(wrapper);
      await completar(form, 'B', '25');
      api.post.mockRejectedValueOnce(errorHttp(status, 'La sección no se pudo guardar'));
      await form.get('form').trigger('submit');
      await flushPromises();
      expect(wrapper.findComponent(FormularioSeccion).exists()).toBe(true);
      expect(form.get('input[type="text"]').element).toHaveProperty('value', 'B');
      expect(form.get('input[type="number"]').element).toHaveProperty('value', '25');
      expect(form.get('[role="alert"]').text()).not.toContain('Unauthorized');
      expect(boton(form, 'Guardar sección').attributes('disabled')).toBeUndefined();
    },
  );

  it('impide doble guardado, cambios de año y cierre durante una solicitud', async () => {
    const { wrapper, router } = await abrir();
    const form = await agregar(wrapper);
    await completar(form);
    const guardar = api.post.getMockImplementation()!;
    let resolver!: () => void;
    const espera = new Promise<void>((r) => {
      resolver = r;
    });
    api.post.mockImplementationOnce(async (url, datos, config) => {
      await espera;
      return guardar(url, datos, config);
    });
    await form.get('form').trigger('submit');
    await form.get('form').trigger('submit');
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(boton(form, 'Cancelar').attributes('disabled')).toBeDefined();
    await form.get('[role="dialog"]').trigger('keydown', { key: 'Escape' });
    await router.push({ name: 'director-configuracion-secciones', query: { anio: ANIO_FUTURO } });
    expect(router.currentRoute.value.query.anio).toBe(ANIO_ACTIVO);
    expect(wrapper.findComponent(FormularioSeccion).exists()).toBe(true);
    resolver();
    await flushPromises();
    expect(wrapper.findComponent(FormularioSeccion).exists()).toBe(false);
  });

  it('permite tutor opcional, conserva su identidad al editar y libera con null', async () => {
    const { wrapper, store } = await abrir();
    const form = await agregar(wrapper);
    await completar(form);
    await form.findAll('[role="combobox"]')[1]!.trigger('click');
    await form
      .findAll('[role="option"]')
      .find((o) => o.text().includes('Docente Prueba'))!
      .trigger('click');
    await form.get('form').trigger('submit');
    await flushPromises();
    expect(store.secciones.find((s) => s.nombre === 'B')?.tutorDocenteId).toBe(DOCENTE);
    expect(wrapper.text()).toContain('Docente Prueba');
    await wrapper.get('[aria-label="Editar sección B de 1.º de Secundaria"]').trigger('click');
    await flushPromises();
    const edicion = wrapper.getComponent(FormularioSeccion);
    await edicion.get('[role="combobox"]').trigger('click');
    await edicion
      .findAll('[role="option"]')
      .find((o) => o.text() === 'Sin tutor asignado')!
      .trigger('click');
    await edicion.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch.mock.calls[0]?.[1]).toMatchObject({ tutorDocenteId: null });
    expect(store.secciones.find((s) => s.nombre === 'B')?.tutorDocenteId).toBeNull();
  });

  it('muestra vacío y distingue consulta fallida de un año sin secciones', async () => {
    const { wrapper, store } = await abrir();
    await elegirAnio(wrapper, '2027');
    expect(wrapper.text()).toContain('Este año todavía no tiene secciones');
    expect(store.totalCapacidad).toBe(0);
    const original = api.get.getMockImplementation()!;
    api.get.mockImplementation(async (url, config) => {
      if (url === '/seccion-grado-anio') {
        throw errorHttp(403, 'Forbidden');
      }
      return original(url, config);
    });
    await boton(wrapper, 'Actualizar').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('No tiene permisos');
    expect(wrapper.text()).not.toContain('Este año todavía no tiene secciones');
    expect(store.listadoDisponible).toBe(false);
  });

  it('no sustituye un año solicitado inexistente por 2027 ni consulta secciones sin año', async () => {
    const { wrapper, store, router } = await abrir('director-configuracion-secciones', {
      anio: 'inexistente',
    });
    expect(wrapper.text()).toContain('El año escolar solicitado no está disponible');
    expect(store.anioSeleccionadoId).toBeNull();
    expect(router.currentRoute.value.query.anio).toBe('inexistente');
    expect(api.get.mock.calls.some(([url]) => url === '/seccion-grado-anio')).toBe(false);
  });

  it('no ofrece configurar secciones desde el resumen académico', async () => {
    const { wrapper, router } = await abrir('director-configuracion-academica', {});
    expect(router.currentRoute.value.query.anio).toBe(ANIO_FUTURO);
    expect(wrapper.text()).not.toContain('Configurar secciones');
  });

  it('no ofrece volver a configuración desde secciones', async () => {
    const { wrapper } = await abrir('director-configuracion-secciones', {});
    expect(wrapper.text()).not.toContain('Volver a configuración');
  });

  it('selecciona el activo en acceso directo sin query y conserva la selección al recargar', async () => {
    const { router, store } = await abrir('director-configuracion-secciones', {});
    expect(router.currentRoute.value.query.anio).toBe(ANIO_ACTIVO);
    await router.replace({ query: { anio: ANIO_FUTURO } });
    await flushPromises();
    expect(store.anioSeleccionadoId).toBe(ANIO_FUTURO);
    const nueva = await abrir('director-configuracion-secciones', { anio: ANIO_FUTURO });
    expect(nueva.store.anioSeleccionadoId).toBe(ANIO_FUTURO);
  });

  it('tampoco sustituye por 2027 una selección explícita inválida en el asistente', async () => {
    const { wrapper, router } = await abrir('director-configuracion-academica', {
      anio: 'inexistente',
    });
    expect(wrapper.text()).toContain('El año escolar seleccionado no está disponible');
    expect(router.currentRoute.value.query.anio).toBe('inexistente');
    expect(
      api.get.mock.calls.some(([url]) => url.startsWith('/configuracion-evaluacion/anio-escolar/')),
    ).toBe(false);
  });

  it('CA-75: avisa que el tutor de una sección está inactivo y marca esa fila, sin liberar la tutoría', async () => {
    const { wrapper, store } = await abrir();
    expect(wrapper.text()).not.toContain('está inactivo');
    store.secciones[0] = {
      ...store.secciones[0]!,
      tutorDocenteId: DOCENTE,
      docente: {
        id: DOCENTE,
        activo: false,
        codigoDocente: 'DOC-PRUEBA',
        persona: { nombres: 'Docente', apellidoPaterno: 'Prueba' },
      },
    };
    await flushPromises();
    await wrapper.get('[aria-label="Ver secciones de 1.º de Secundaria"]').trigger('click');
    await flushPromises();

    const aviso = wrapper.find('.base-alerta--advertencia');
    expect(aviso.text()).toContain(
      'El tutor de la sección 1.º de Secundaria A (Docente Prueba) está inactivo',
    );
    expect(aviso.text()).toContain('Cambie el tutor desde «Editar sección»');
    const fila = wrapper.get('[data-seccion-id]');
    expect(fila.text()).toContain('Docente Prueba');
    expect(fila.text()).toContain('Inactivo');
    expect(store.secciones[0]?.tutorDocenteId).toBe(DOCENTE);
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('CA-75: con el tutor activo no hay aviso ni marca de inactivo', async () => {
    const { wrapper, store } = await abrir();
    store.secciones[0] = {
      ...store.secciones[0]!,
      tutorDocenteId: DOCENTE,
      docente: {
        id: DOCENTE,
        activo: true,
        codigoDocente: 'DOC-PRUEBA',
        persona: { nombres: 'Docente', apellidoPaterno: 'Prueba' },
      },
    };
    await flushPromises();
    await wrapper.get('[aria-label="Ver secciones de 1.º de Secundaria"]').trigger('click');
    await flushPromises();

    expect(wrapper.text()).not.toContain('está inactivo');
    expect(wrapper.get('[data-seccion-id]').text()).not.toContain('Inactivo');
  });

  it('no bloquea crear el mismo nombre en otro grado del mismo año', async () => {
    const { wrapper } = await abrir();
    await wrapper.get('[aria-label="Agregar sección a 2.º de Secundaria"]').trigger('click');
    await flushPromises();
    const form = wrapper.getComponent(FormularioSeccion);
    await completar(form, 'A', '20');
    await form.get('form').trigger('submit');
    await flushPromises();
    expect(api.post.mock.calls[0]?.[1]).toMatchObject({ gradoId: GRADO_DOS, nombre: 'A' });
  });
});
