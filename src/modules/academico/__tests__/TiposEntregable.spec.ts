import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import EntregableConfirmacion from '../components/entregables/EntregableConfirmacion.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import { useEntregablesStore } from '../stores/entregablesStore';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

/**
 * @author Equipo Académico
 * @date 2026-12-09
 * @description Entregables organizados por tipo (Prácticas: Práctica 1, Práctica 2...). El tipo es
 * un entregable raíz: no hay una entidad nueva.
 */
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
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

async function abrir() {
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
  await router.push('/cursos/asignacion-a');
  const wrapper = mount(RegistroEntregablesView, { global: { plugins: [pinia, router] } });
  desmontar.push(() => wrapper.unmount());
  await flushPromises();

  const pulsar = async (texto: string) => {
    await wrapper
      .findAll('button')
      .find((boton) => boton.text() === texto)!
      .trigger('click');
    await flushPromises();
  };
  const completar = async (nombre: string, tipo: string, nombreTipo?: string, peso?: string) => {
    await pulsar('Crear entregable');
    const formulario = wrapper.getComponent(EntregableFormulario);
    await formulario.get('#entregable-tipo').setValue(tipo);
    if (nombreTipo !== undefined) {
      await formulario.get('#entregable-tipo-nombre').setValue(nombreTipo);
    }
    if (peso) {
      await formulario.get('#entregable-tipo-peso').setValue(peso);
    }
    await formulario.get('#entregable-nombre').setValue(nombre);
    await formulario.get('#entregable-descripcion').setValue(`Indicaciones de ${nombre}`);
    await formulario.get('form').trigger('submit');
    return formulario;
  };
  return { wrapper, store: useEntregablesStore(), pulsar, completar };
}

describe('Entregables organizados por tipo', () => {
  it('crea el tipo junto con su primer entregable y luego lo reutiliza', async () => {
    const { wrapper, store, pulsar, completar } = await abrir();

    await completar('Práctica 1', 'nuevo', 'Prácticas', '2');
    expect(wrapper.getComponent(EntregableConfirmacion).text()).toContain(
      'Prácticas (nuevo, peso 2',
    );
    await pulsar('Guardar borrador');

    const tipo = store.entregables.find(({ nombre }) => nombre === 'Prácticas')!;
    expect(tipo).toMatchObject({ entregablePadreId: null, peso: 2 });
    expect(store.entregables.find(({ nombre }) => nombre === 'Práctica 1')).toMatchObject({
      entregablePadreId: tipo.id,
      peso: 1,
    });

    await completar('Práctica 2', tipo.id);
    await pulsar('Guardar borrador');

    expect(store.entregables.filter(({ entregablePadreId }) => !entregablePadreId)).toHaveLength(1);
    expect(store.entregables.filter((e) => e.entregablePadreId === tipo.id)).toHaveLength(2);
    expect(wrapper.text()).toContain('Tipo de entregable');
  });

  it('no repite el tipo al reintentar si falló el registro del entregable', async () => {
    const { store, pulsar, completar } = await abrir();
    const registrar = api.post.getMockImplementation()!;
    await completar('Examen parcial', 'nuevo', 'Exámenes');
    api.post
      .mockImplementationOnce(registrar)
      .mockRejectedValueOnce(new Error('Sin conexión con el servidor'));

    await pulsar('Guardar borrador');
    expect(store.entregables.map(({ nombre }) => nombre)).toEqual(['Exámenes']);

    await pulsar('Guardar borrador');
    expect(store.entregables).toHaveLength(2);
    expect(store.entregables.map(({ nombre }) => nombre)).toContain('Examen parcial');
  });

  it('exige el nombre del tipo y no admite uno repetido', async () => {
    const { store, pulsar, completar } = await abrir();
    const formulario = await completar('Práctica 1', 'nuevo', '  ');
    expect(formulario.text()).toContain('Ingresa el nombre del tipo de entregable');
    await formulario.get('#entregable-tipo-nombre').setValue('Prácticas');
    await formulario.get('form').trigger('submit');
    await pulsar('Guardar borrador');

    const repetido = await completar('Práctica 2', 'nuevo', 'prácticas');
    expect(repetido.text()).toContain('Ya existe el tipo');
    expect(store.entregables).toHaveLength(2);
  });

  it('sin tipo conserva el registro independiente de siempre', async () => {
    const { store, pulsar, completar } = await abrir();
    await completar('Proyecto libre', '');
    await pulsar('Guardar borrador');

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(store.entregables).toHaveLength(1);
    expect(store.entregables[0]).toMatchObject({ entregablePadreId: null });
  });
});
