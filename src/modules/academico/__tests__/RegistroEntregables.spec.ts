import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';

import EntregableConfirmacion from '../components/entregables/EntregableConfirmacion.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { CrearEntregableApiDto } from '../types/EntregablesApi';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
});
const desmontar: Array<() => void> = [];
let api: ReturnType<typeof instalarApiEntregablesPrueba>;
beforeEach(() => {
  vi.restoreAllMocks();
  api = instalarApiEntregablesPrueba();
});
afterEach(() => {
  desmontar.splice(0).forEach((fn) => fn());
});

async function abrir(seccion: string) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/cursos',
        name: 'docente-cursos-entregables',
        component: { template: '<div>Cursos</div>' },
      },
      {
        path: '/cursos/:asignacionCursoId',
        name: 'docente-registro-entregables',
        component: RegistroEntregablesView,
      },
    ],
  });
  await router.push(`/cursos/asignacion-${seccion}`);
  const wrapper = mount(RegistroEntregablesView, { global: { plugins: [pinia, router] } });
  desmontar.push(() => wrapper.unmount());
  await flushPromises();
  return { wrapper, router, store: useEntregablesStore() };
}

async function revisarNuevo(wrapper: VueWrapper) {
  await wrapper
    .findAll('button')
    .find((boton) => boton.text() === 'Crear entregable')!
    .trigger('click');
  const formulario = wrapper.getComponent(EntregableFormulario);
  await formulario.get('#entregable-nombre').setValue('Borrador de investigación');
  await formulario.get('#entregable-descripcion').setValue('Indicaciones del borrador');
  await formulario.get('form').trigger('submit');
  return wrapper.getComponent(EntregableConfirmacion);
}

describe('Registro de entregables: AC09 y AC10', () => {
  it('guarda un borrador, cancela cambios de pesos y actualiza tarjetas y detalle', async () => {
    const { wrapper, router, store } = await abrir('a');
    const boton = (texto: string) => wrapper.findAll('button').find((b) => b.text() === texto)!;
    await boton('Crear entregable').trigger('click');
    const formulario = wrapper.getComponent(EntregableFormulario);
    await formulario.get('#entregable-nombre').setValue('Investigación genética');
    await formulario.get('#entregable-descripcion').setValue('Indicaciones pedagógicas originales');
    await formulario.get('#entregable-fecha').setValue('2026-11-10');
    await formulario.get('form').trigger('submit');
    expect(store.entregables).toHaveLength(0);
    expect(api.post).not.toHaveBeenCalled();
    expect(wrapper.getComponent(EntregableConfirmacion).text()).toContain(
      'todavía no estará disponible para registrar notas',
    );
    expect(wrapper.getComponent(EntregableConfirmacion).text()).not.toContain('publicar');
    await boton('Guardar borrador').trigger('click');
    await flushPromises();
    expect(store.entregables).toHaveLength(1);
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/entregable', {
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      entregablePadreId: null,
      titulo: 'Investigación genética',
      descripcion: 'Indicaciones pedagógicas originales',
      fechaLimite: '2026-11-10',
      pesoComponente: 1,
      estado: 'BORRADOR',
    });
    expect(api.registros[0]!.estado).toBe('BORRADOR');
    expect(wrapper.findComponent(EntregableConfirmacion).exists()).toBe(false);
    expect(wrapper.get('.entregable-tarjeta').text()).toContain('Borrador');
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
    expect(wrapper.getComponent(BaseSelect).props('modelValue')).toBe('periodo-abierto');
    const original = { ...store.entregables[0]! };
    expect(original.peso).toBe(1);
    expect(original.estado).toBe('BORRADOR');
    await entregablesService.registrar({ ...original, nombre: 'Exposición genética' });
    await store.cargar(original.asignacionCursoId, original.periodoAcademicoId, 'ABIERTO');
    await flushPromises();

    await boton('Configurar ponderaciones').trigger('click');
    await wrapper.getComponent(EntregablePonderaciones).findAll('input')[0]!.setValue('9');
    await boton('Cancelar').trigger('click');
    expect(store.entregables.map((e) => e.peso)).toEqual([1, 1]);
    await boton('Configurar ponderaciones').trigger('click');
    let modal = wrapper.getComponent(EntregablePonderaciones);
    expect((modal.findAll('input')[0]!.element as HTMLInputElement).value).toBe('1');
    await modal.findAll('input')[0]!.setValue('2');
    await modal.findAll('input')[1]!.setValue('3');
    await modal.get('form').trigger('submit');
    expect(store.entregables.map((e) => e.peso)).toEqual([1, 1]);
    await modal.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.findComponent(EntregablePonderaciones).exists()).toBe(false);
    expect(wrapper.findAll('.entregable-tarjeta')[0]!.text()).toContain('Peso: 2');
    expect(wrapper.findAll('.entregable-tarjeta')[1]!.text()).toContain('Peso: 3');
    expect(store.entregables[0]).toEqual({ ...original, peso: 2 });
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Ver detalle')!
      .trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).props('entregable')).toEqual({
      ...original,
      peso: 2,
    });
    expect(wrapper.getComponent(EntregableDetalle).text()).toContain('Borrador');
    await boton('Cerrar').trigger('click');

    await boton('Configurar ponderaciones').trigger('click');
    modal = wrapper.getComponent(EntregablePonderaciones);
    await modal.findAll('input')[0]!.setValue('8');
    await router.push('/cursos/asignacion-b');
    await flushPromises();
    expect(wrapper.findComponent(EntregablePonderaciones).exists()).toBe(false);
    expect(wrapper.findAll('.entregable-tarjeta')).toHaveLength(0);
    await router.push('/cursos/asignacion-a');
    await flushPromises();
    expect(store.entregables.map((e) => e.peso)).toEqual([2, 3]);
  });

  it('espera la respuesta del POST y bloquea los controles mientras guarda', async () => {
    const { wrapper, store } = await abrir('a');
    const confirmacion = await revisarNuevo(wrapper);
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    api.post.mockImplementationOnce(async (_url, payload) => {
      await espera;
      const creado = { ...(payload as CrearEntregableApiDto), id: 'borrador-confirmado' };
      api.registros.push(creado);
      return { data: creado };
    });
    await confirmacion
      .findAll('button')
      .find((boton) => boton.text() === 'Guardar borrador')!
      .trigger('click');
    expect(store.cargando).toBe(true);
    expect(store.entregables).toHaveLength(0);
    expect(api.registros).toHaveLength(0);
    expect(confirmacion.text()).toContain('Guardando...');
    expect(
      confirmacion.findAll('button').every((boton) => boton.attributes('disabled') !== undefined),
    ).toBe(true);
    confirmacion.vm.$emit('confirmar');
    expect(api.post).toHaveBeenCalledTimes(1);
    terminar();
    await flushPromises();
    expect(store.cargando).toBe(false);
    expect(wrapper.findComponent(EntregableConfirmacion).exists()).toBe(false);
    expect(store.entregables[0]).toMatchObject({ id: 'borrador-confirmado', estado: 'BORRADOR' });
    expect(wrapper.get('.entregable-tarjeta').text()).toContain('Borrador');
  });

  it('conserva la revisión y muestra el error real del servidor si falla el guardado', async () => {
    const { wrapper, store } = await abrir('a');
    const confirmacion = await revisarNuevo(wrapper);
    const datos = { ...confirmacion.props('datos') };
    api.post.mockRejectedValueOnce(
      new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'No tiene permisos para guardar en esta asignación' },
      }),
    );
    const guardar = () =>
      confirmacion.findAll('button').find((boton) => boton.text() === 'Guardar borrador')!;
    await guardar().trigger('click');
    await flushPromises();
    expect(wrapper.findComponent(EntregableConfirmacion).exists()).toBe(true);
    expect(confirmacion.props('datos')).toEqual(datos);
    expect(confirmacion.text()).toContain('No tiene permisos para guardar en esta asignación');
    expect(store.entregables).toHaveLength(0);
    expect(api.registros).toHaveLength(0);
    expect(store.cargando).toBe(false);
    expect(guardar().attributes('disabled')).toBeUndefined();
    await guardar().trigger('click');
    await flushPromises();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.registros).toHaveLength(1);
    expect(store.entregables[0]!.estado).toBe('BORRADOR');
    expect(wrapper.findComponent(EntregableConfirmacion).exists()).toBe(false);
  });

  it('cancela la revisión sin enviar un POST y conserva los datos al volver al formulario', async () => {
    const { wrapper, store } = await abrir('a');
    const confirmacion = await revisarNuevo(wrapper);
    await confirmacion
      .findAll('button')
      .find((boton) => boton.text() === 'Volver a editar')!
      .trigger('click');
    const formulario = wrapper.getComponent(EntregableFormulario);
    expect((formulario.get('#entregable-nombre').element as HTMLInputElement).value).toBe(
      'Borrador de investigación',
    );
    expect((formulario.get('#entregable-descripcion').element as HTMLTextAreaElement).value).toBe(
      'Indicaciones del borrador',
    );
    await formulario.get('form').trigger('submit');
    await wrapper
      .getComponent(EntregableConfirmacion)
      .get('[aria-label="Cerrar confirmación"]')
      .trigger('click');
    expect(wrapper.findComponent(EntregableConfirmacion).exists()).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
    expect(store.entregables).toHaveLength(0);
  });

  it('recupera el borrador desde HTTP con una instancia nueva de Pinia', async () => {
    const { wrapper, store } = await abrir('a');
    const confirmacion = await revisarNuevo(wrapper);
    await confirmacion
      .findAll('button')
      .find((boton) => boton.text() === 'Guardar borrador')!
      .trigger('click');
    await flushPromises();
    const original = { ...store.entregables[0]! };
    const recargado = await abrir('a');
    expect(recargado.store).not.toBe(store);
    expect(recargado.store.entregables).toEqual([original]);
    expect(recargado.store.entregables[0]!.estado).toBe('BORRADOR');
    expect(recargado.wrapper.get('.entregable-tarjeta').text()).toContain('Borrador');
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/entregable', {
      params: {
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        soloPadres: true,
      },
    });
  });

  it.each([
    ['BORRADOR', 'Borrador'],
    ['HABILITADO', 'Publicado'],
    ['CERRADO', 'Cerrado'],
  ] as const)('conserva %s y muestra «%s» en tarjeta y detalle', async (estado, etiqueta) => {
    api.registros.push({
      id: 'existente',
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      entregablePadreId: null,
      titulo: 'Entregable existente',
      descripcion: 'Descripción',
      fechaLimite: null,
      pesoComponente: 1,
      estado,
    });
    const { wrapper, store } = await abrir('a');
    expect(store.entregables[0]!.estado).toBe(estado);
    expect(wrapper.get('.entregable-tarjeta').text()).toContain(etiqueta);
    expect(
      wrapper
        .get('.entregable-tarjeta')
        .findAll('button')
        .map((boton) => boton.text()),
    ).toEqual(estado === 'BORRADOR' ? ['Ver detalle', 'Editar', 'Eliminar'] : ['Ver detalle']);
    await wrapper.get('.entregable-tarjeta button').trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).text()).toContain(etiqueta);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('muestra el estado real y bloquea la configuración de un periodo cerrado', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    await entregablesService.registrar({
      asignacionCursoId: 'asignacion-c',
      periodoAcademicoId: 'periodo-abierto',
      entregablePadreId: null,
      nombre: 'Proyecto',
      descripcion: 'Descripción',
      fechaLimite: null,
      peso: 1,
    });
    const { wrapper } = await abrir('c');
    expect(wrapper.text()).toContain('Estado del periodo: Cerrado');
    const configurar = wrapper
      .findAll('button')
      .find((b) => b.text() === 'Configurar ponderaciones')!;
    expect(configurar.attributes('disabled')).toBeDefined();
    await configurar.trigger('click');
    expect(wrapper.findComponent(EntregablePonderaciones).exists()).toBe(false);
  });

  it('selecciona el periodo abierto y consulta el contexto al cambiar a un periodo cerrado', async () => {
    api.periodos.unshift({
      ...api.periodos[0]!,
      id: 'periodo-cerrado',
      orden: 3,
      estado: 'CERRADO',
    });
    const { wrapper } = await abrir('a');
    expect(wrapper.getComponent(BaseSelect).props('modelValue')).toBe('periodo-abierto');
    await wrapper.get('#periodo-entregables').trigger('click');
    await wrapper
      .findAll('[role="option"]')
      .find((opcion) => opcion.text().includes('Periodo 3'))!
      .trigger('click');
    await flushPromises();
    expect(api.get).toHaveBeenCalledWith('/entregable', {
      params: {
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-cerrado',
        soloPadres: true,
      },
    });
    expect(wrapper.text()).toContain('Estado del periodo: Cerrado');
    const crear = wrapper.findAll('button').find((b) => b.text() === 'Crear entregable')!;
    expect(crear.attributes('disabled')).toBeDefined();
  });

  it('no inventa un periodo si el año de la asignación no tiene periodos', async () => {
    api.periodos.splice(0);
    const { wrapper } = await abrir('a');
    expect(wrapper.text()).toContain('Sin periodos disponibles');
    expect(api.get.mock.calls.some(([url]) => url === '/entregable')).toBe(false);
    const crear = wrapper.findAll('button').find((b) => b.text() === 'Crear entregable')!;
    expect(crear.attributes('disabled')).toBeDefined();
  });

  it('rechaza una asignación ajena sin consultar sus entregables', async () => {
    const { wrapper } = await abrir('ajena');
    expect(wrapper.text()).toContain('Curso no encontrado');
    expect(api.get.mock.calls.map(([url]) => url)).toEqual(['/docentes/me/asignaciones']);
  });
});
