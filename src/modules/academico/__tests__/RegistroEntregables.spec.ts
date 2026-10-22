import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import { PERIODOS_ACADEMICOS_DEMO } from '../utils/periodosAcademicosDemo';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
});
const desmontar: Array<() => void> = [];
afterEach(() => {
  desmontar.splice(0).forEach((fn) => fn());
  PERIODOS_ACADEMICOS_DEMO['demo-bimestre-4'] = 'ACTIVO';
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
  await router.push(`/cursos/demo-biologia-3${seccion}`);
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
    await store.cargar(original.asignacionCursoId, original.periodoAcademicoId);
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
    await router.push('/cursos/demo-biologia-3b');
    await flushPromises();
    expect(wrapper.findComponent(EntregablePonderaciones).exists()).toBe(false);
    expect(wrapper.findAll('.entregable-tarjeta')).toHaveLength(0);
    await router.push('/cursos/demo-biologia-3a');
    await flushPromises();
    expect(store.entregables.map((e) => e.peso)).toEqual([2, 3]);
  });

  it('muestra el estado simulado y bloquea la configuración de un periodo cerrado', async () => {
    PERIODOS_ACADEMICOS_DEMO['demo-bimestre-4'] = 'CERRADO';
    await entregablesService.registrar({
      asignacionCursoId: 'demo-biologia-3c',
      periodoAcademicoId: 'demo-bimestre-4',
      entregablePadreId: null,
      nombre: 'Proyecto',
      descripcion: 'Descripción',
      fechaLimite: null,
      peso: 1,
    });
    const { wrapper } = await abrir('c');
    expect(wrapper.text()).toContain('Estado del periodo (simulado): Cerrado');
    const configurar = wrapper
      .findAll('button')
      .find((b) => b.text() === 'Configurar ponderaciones')!;
    expect(configurar.attributes('disabled')).toBeDefined();
    await configurar.trigger('click');
    expect(wrapper.findComponent(EntregablePonderaciones).exists()).toBe(false);
  });
});
