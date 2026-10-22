import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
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

describe('Registro de entregables: AC09 y AC10', () => {
  it('crea, confirma, cancela un borrador, guarda pesos y actualiza tarjetas y detalle', async () => {
    const { wrapper, router, store } = await abrir('a');
    const boton = (texto: string) => wrapper.findAll('button').find((b) => b.text() === texto)!;
    await boton('Crear entregable').trigger('click');
    const formulario = wrapper.getComponent(EntregableFormulario);
    await formulario.get('#entregable-nombre').setValue('Investigación genética');
    await formulario.get('#entregable-descripcion').setValue('Indicaciones pedagógicas originales');
    await formulario.get('#entregable-fecha').setValue('2026-11-10');
    await formulario.get('form').trigger('submit');
    expect(store.entregables).toHaveLength(0);
    await boton('Confirmar y publicar').trigger('click');
    await flushPromises();
    expect(store.entregables).toHaveLength(1);
    const original = { ...store.entregables[0]! };
    expect(original.peso).toBe(1);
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
