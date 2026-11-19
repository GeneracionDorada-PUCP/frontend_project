import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rutasAcademicoPrivadas } from '@/modules/academico/rutas';
import { configurarPermisos } from '@/shared/composables/usePermisos';
import FormularioSeccion from '../components/FormularioSeccion.vue';
import {
  ANIO_ACTIVO,
  AULA_CHICA,
  AULA_GRANDE,
  GRADO_UNO,
  instalarApiSecciones,
} from './fixtures/seccionesHttp';

/** F2: el aula base (espacio) de cada sección, desde la configuración de secciones del Director. */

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

async function abrir() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/inicio', name: 'inicio', component: { template: '<div />' } },
      { path: '/', children: rutasAcademicoPrivadas },
    ],
  });
  await router.push({ name: 'director-configuracion-secciones', query: { anio: ANIO_ACTIVO } });
  const wrapper = mount(RouterView, {
    global: { plugins: [createPinia(), router], stubs: { teleport: true } },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return wrapper;
}

async function agregar(wrapper: VueWrapper) {
  await wrapper.get('[aria-label="Agregar sección a 1.º de Secundaria"]').trigger('click');
  await flushPromises();
  return wrapper.getComponent(FormularioSeccion);
}

async function editarA(wrapper: VueWrapper) {
  await wrapper.get('[aria-label="Ver secciones de 1.º de Secundaria"]').trigger('click');
  await wrapper.get('[aria-label="Editar sección A de 1.º de Secundaria"]').trigger('click');
  await flushPromises();
  return wrapper.getComponent(FormularioSeccion);
}

/** El selector «Aula base» es el último de la ventana (después del grado, si lo hay, y del tutor). */
function selectorAulaBase(form: Pick<VueWrapper, 'findAll'>) {
  const combos = form.findAll('[role="combobox"]');
  return combos[combos.length - 1]!;
}

async function elegirAula(form: Pick<VueWrapper, 'findAll'>, texto: string) {
  await selectorAulaBase(form).trigger('click');
  await form
    .findAll('[role="option"]')
    .find((o) => o.text().includes(texto))!
    .trigger('click');
}

async function completar(form: Pick<VueWrapper, 'get'>, nombre = 'B', aforo = '25') {
  await form.get('input[type="text"]').setValue(nombre);
  await form.get('input[type="number"]').setValue(aforo);
}

describe('F2: recordatorio de aula base', () => {
  it('avisa qué sección no tiene aula base y que sin ella no se aprueba el horario', async () => {
    const wrapper = await abrir();

    expect(wrapper.text()).toContain('Falta el aula base en 1 sección: 1.º de Secundaria A.');
    expect(wrapper.text()).toContain('el horario necesita el aula de cada sección');
    expect(wrapper.text()).toContain('no se podrá aprobar sin ella');
  });

  it('con varias secciones sin aula dice cuántas son y las lista', async () => {
    api.registros.push({ ...api.registros[0]!, id: 'seccion-b', nombre: 'B' });
    const wrapper = await abrir();

    expect(wrapper.text()).toContain('Faltan aulas base en 2 secciones');
    expect(wrapper.text()).toContain('1.º de Secundaria A');
    expect(wrapper.text()).toContain('1.º de Secundaria B');
  });

  it('no avisa cuando todas las secciones tienen aula base', async () => {
    api.registros[0]!.espacioId = AULA_GRANDE;
    api.registros[0]!.espacio = { id: AULA_GRANDE, nombre: 'Aula 1.° A', capacidad: 35 };
    const wrapper = await abrir();

    expect(wrapper.text()).not.toContain('aula base en');
  });

  it('el aviso desaparece apenas se asigna el aula base', async () => {
    const wrapper = await abrir();
    const form = await editarA(wrapper);

    await elegirAula(form, 'Aula 1.° A');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.text()).not.toContain('Falta el aula base');
  });
});

describe('F2: aula base de la sección', () => {
  it('la tabla de secciones muestra el aula base de cada sección o «Sin aula base»', async () => {
    api.registros[0]!.espacioId = AULA_GRANDE;
    api.registros[0]!.espacio = { id: AULA_GRANDE, nombre: 'Aula 1.° A', capacidad: 35 };
    api.registros.push({
      ...api.registros[0]!,
      id: 'seccion-b',
      nombre: 'B',
      espacioId: null,
      espacio: null,
    });
    const wrapper = await abrir();

    await wrapper.get('[aria-label="Ver secciones de 1.º de Secundaria"]').trigger('click');
    const filas = wrapper.findAll('[data-seccion-id]').map((f) => f.text());

    expect(wrapper.text()).toContain('Aula base');
    expect(filas[0]).toContain('Aula 1.° A');
    expect(filas[1]).toContain('Sin aula base');
  });

  it('crear con aula base envía el espacioId', async () => {
    const wrapper = await abrir();
    const form = await agregar(wrapper);
    await completar(form);

    await elegirAula(form, 'Aula 1.° A');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.post).toHaveBeenCalledWith(
      '/seccion-grado-anio',
      expect.objectContaining({ nombre: 'B', aforo: 25, espacioId: AULA_GRANDE }),
    );
  });

  it('crear sin aula base no envía espacioId', async () => {
    const wrapper = await abrir();
    const form = await agregar(wrapper);
    await completar(form);

    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.post.mock.calls[0]?.[1]).not.toHaveProperty('espacioId');
  });

  it('ofrece solo espacios activos y deshabilita el que ya es aula base de otra sección', async () => {
    api.registros[0]!.espacioId = AULA_GRANDE;
    const wrapper = await abrir();
    const form = await agregar(wrapper);

    await selectorAulaBase(form).trigger('click');
    const opciones = form.findAll('[role="option"]');
    const textos = opciones.map((o) => o.text());

    expect(textos.some((t) => t.includes('Sin aula base'))).toBe(true);
    expect(textos.some((t) => t.includes('Aula chica'))).toBe(true);
    expect(textos.some((t) => t.includes('Aula cerrada'))).toBe(false);
    const grande = opciones.find((o) => o.text().includes('Aula 1.° A'))!;
    expect(grande.attributes('aria-disabled')).toBe('true');
  });

  it('un aforo mayor que la capacidad del aula se señala en el aula base y no se envía', async () => {
    const wrapper = await abrir();
    const form = await agregar(wrapper);
    await completar(form, 'B', '30');

    await elegirAula(form, 'Aula chica');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.post).not.toHaveBeenCalled();
    expect(form.text()).toContain('La capacidad del aula (20) no alcanza para el aforo (30).');
  });

  it('al editar muestra el aula base actual y quitarla envía espacioId null', async () => {
    api.registros[0]!.espacioId = AULA_GRANDE;
    api.registros[0]!.espacio = { id: AULA_GRANDE, nombre: 'Aula 1.° A', capacidad: 35 };
    const wrapper = await abrir();
    const form = await editarA(wrapper);
    expect(selectorAulaBase(form).text()).toContain('Aula 1.° A');

    await elegirAula(form, 'Sin aula base');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.patch.mock.calls[0]?.[1]).toMatchObject({ espacioId: null });
  });

  it('al editar sin tocar el aula base no envía espacioId', async () => {
    api.registros[0]!.espacioId = AULA_GRANDE;
    api.registros[0]!.espacio = { id: AULA_GRANDE, nombre: 'Aula 1.° A', capacidad: 35 };
    const wrapper = await abrir();
    const form = await editarA(wrapper);
    await completar(form, 'A', '32');

    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.patch.mock.calls[0]?.[1]).not.toHaveProperty('espacioId');
  });

  it('cambiar a otra aula al editar envía el nuevo espacioId', async () => {
    const wrapper = await abrir();
    const form = await editarA(wrapper);

    await elegirAula(form, 'Aula 1.° A');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.patch.mock.calls[0]?.[1]).toMatchObject({ espacioId: AULA_GRANDE });
    expect(AULA_CHICA).not.toBe(AULA_GRANDE);
  });

  it('si no se pueden cargar los espacios avisa y deja guardar la sección sin aula base', async () => {
    // Se parte del fixture real y solo se rompe la consulta de espacios.
    vi.restoreAllMocks();
    api = instalarApiSecciones();
    const original = api.get.getMockImplementation()!;
    api.get.mockImplementation(async (url, config) => {
      if (url === '/espacios') {
        throw new Error('sin conexión');
      }
      return original(url, config);
    });
    const wrapper = await abrir();
    const form = await agregar(wrapper);
    await completar(form);

    expect(form.text()).toContain('No se pudieron cargar los espacios');
    await form.get('form').trigger('submit');
    await flushPromises();

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(GRADO_UNO).toBeTruthy();
  });

  it('el año escolar se muestra solo en el selector, sin repetirlo al lado con su estado', async () => {
    const wrapper = await abrir();

    expect(wrapper.find('.secciones-contexto').exists()).toBe(false);
    expect(wrapper.text()).not.toMatch(/Año 20\d\d/);
  });

  it('«Volver a Configuración» está en la cabecera, igual que en las demás configuraciones', async () => {
    const wrapper = await abrir();

    expect(wrapper.get('.page-header').text()).toContain('Volver a Configuración');
  });
});
