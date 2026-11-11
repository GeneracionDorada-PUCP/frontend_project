import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregableEliminarConfirmacion from '../components/entregables/EntregableEliminarConfirmacion.vue';
import { useEntregablesStore } from '../stores/entregablesStore';
import { entregablesService } from '../services/entregablesService';
import type { EditarEntregablePayload } from '../types/Entregable';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const montados: VueWrapper[] = [];
beforeEach(() => {
  vi.restoreAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
  api = instalarApiEntregablesPrueba();
  for (let i = 0; i < 5; i++) {
    api.registros.push({
      id: `n${i}`,
      titulo: `Nodo ${i + 1}`,
      descripcion: `Indicaciones ${i + 1}`,
      entregablePadreId: i ? `n${i - 1}` : null,
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      estado: 'BORRADOR',
      pesoComponente: i + 3,
      competenciaId: i === 4 ? 'competencia-hoja' : null,
      fechaLimite: '2026-11-10T00:00:00.000Z',
    });
  }
});
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});
function boton(wrapper: Pick<VueWrapper, 'findAll'>, texto: string) {
  const encontrado = wrapper.findAll('button').find((b) => b.text() === texto);
  if (!encontrado) {
    throw new Error(`No se encontró ${texto}`);
  }
  return encontrado;
}
function errorHttp(status: number, message: string) {
  return new AxiosError('Error HTTP', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Error',
    config: { headers: new AxiosHeaders() },
    headers: {},
    data: { message },
  });
}
async function abrir() {
  const pinia = createPinia();
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/cursos', name: 'docente-cursos-entregables', component: { template: '<div />' } },
      { path: '/cursos/:asignacionCursoId', component: RegistroEntregablesView },
    ],
  });
  await router.push('/cursos/asignacion-a');
  const wrapper = mount(RegistroEntregablesView, { global: { plugins: [pinia, router] } });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, store: useEntregablesStore(pinia), router };
}
async function detalleDe(wrapper: VueWrapper, indice: number) {
  for (let i = 0; i < indice; i++) {
    const expansion = wrapper.find(`[aria-label="Expandir Nodo ${i + 1}"]`);
    if (expansion.exists()) {
      await expansion.trigger('click');
    }
  }
  await boton(wrapper.get(`[data-nodo-id="n${indice}"]`), 'Ver detalle').trigger('click');
  return wrapper.getComponent(EntregableDetalle);
}
async function editar(wrapper: VueWrapper, indice: number) {
  const detalle = await detalleDe(wrapper, indice);
  // Se conserva el contrato de eventos; el pie del detalle ya no ofrece editar el nodo actual.
  detalle.vm.$emit('editar');
  await flushPromises();
  return wrapper.getComponent(EntregableFormulario);
}
const cambio: EditarEntregablePayload = {
  nombre: 'Nombre actualizado',
  descripcion: 'Indicaciones actualizadas',
  fechaLimite: null,
};

describe('Edición de descendientes usando 3C', () => {
  it.each([1, 2, 4])(
    'edita el nodo de índice %s conservando padre, contexto, estado, competencia y peso',
    async (indice) => {
      const { wrapper, store, router } = await abrir();
      const original = { ...api.registros[indice]! };
      const formulario = await editar(wrapper, indice);
      expect(formulario.props('ruta')).toHaveLength(indice + 1);
      expect(formulario.text()).toContain(`Padre: Nodo ${indice}`);
      expect(formulario.findAll('nav button')).toHaveLength(0);
      expect((formulario.get('#entregable-nombre').element as HTMLInputElement).value).toBe(
        original.titulo,
      );
      expect((formulario.get('#entregable-fecha').element as HTMLInputElement).value).toBe(
        '2026-11-10',
      );
      expect(formulario.find('#entregable-peso').exists()).toBe(false);
      await formulario.get('#entregable-nombre').setValue(cambio.nombre);
      await formulario.get('#entregable-descripcion').setValue(cambio.descripcion);
      await formulario.get('#entregable-fecha').setValue('');
      await formulario.get('form').trigger('submit');
      await flushPromises();
      expect(api.patch).toHaveBeenCalledExactlyOnceWith(`/entregable/n${indice}`, {
        titulo: cambio.nombre,
        descripcion: cambio.descripcion,
        fecha_limite: null,
      });
      expect(api.registros[indice]).toEqual({
        ...original,
        titulo: cambio.nombre,
        descripcion: cambio.descripcion,
        fechaLimite: null,
      });
      const detalle = wrapper.getComponent(EntregableDetalle);
      expect(detalle.get('h2').text()).toBe(cambio.nombre);
      expect(detalle.props('ruta')).toHaveLength(indice + 1);
      expect(store.entregables.find((item) => item.id === original.id)?.entregablePadreId).toBe(
        original.entregablePadreId,
      );
      expect(wrapper.findAll('.ponderaciones-resumen__segmento')).toHaveLength(1);
      expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
      expect(wrapper.get(`[data-nodo-id="n${indice}"]`).text()).toContain(cambio.nombre);
    },
  );

  it('cancelar conserva los datos persistidos, regresa al detalle y permite recuperar cambios locales', async () => {
    const { wrapper } = await abrir();
    const formulario = await editar(wrapper, 2);
    await formulario.get('#entregable-nombre').setValue('Pendiente');
    await boton(formulario, 'Cancelar').trigger('click');
    const detalle = wrapper.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n2');
    expect(detalle.get('h2').text()).toBe('Nodo 3');
    expect(api.patch).not.toHaveBeenCalled();
    detalle.vm.$emit('editar');
    await flushPromises();
    expect(
      (
        wrapper.getComponent(EntregableFormulario).get('#entregable-nombre')
          .element as HTMLInputElement
      ).value,
    ).toBe('Pendiente');
  });

  it('conserva el formulario cuando falla PATCH y no actualiza la jerarquía', async () => {
    const { wrapper, store } = await abrir();
    const formulario = await editar(wrapper, 2);
    await formulario.get('#entregable-nombre').setValue('Edición pendiente');
    api.patch.mockRejectedValueOnce(errorHttp(403, 'No tiene permiso para editar'));
    await formulario.get('form').trigger('submit');
    await flushPromises();
    expect(formulario.text()).toContain('No tiene permiso para editar');
    expect((formulario.get('#entregable-nombre').element as HTMLInputElement).value).toBe(
      'Edición pendiente',
    );
    expect(store.entregables.find((item) => item.id === 'n2')?.nombre).toBe('Nodo 3');
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(false);
  });

  it('espera la respuesta y bloquea un segundo PATCH mientras guarda', async () => {
    const { wrapper, store } = await abrir();
    const formulario = await editar(wrapper, 1);
    const original = api.patch.getMockImplementation()!;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    api.patch.mockImplementationOnce(async (url, datos) => {
      await espera;
      return original(url, datos);
    });
    formulario.vm.$emit('guardar', cambio);
    formulario.vm.$emit('guardar', cambio);
    await flushPromises();
    expect(api.patch).toHaveBeenCalledTimes(1);
    expect(store.entregables.find((item) => item.id === 'n1')?.nombre).toBe('Nodo 2');
    terminar();
    await flushPromises();
    expect(store.entregables.find((item) => item.id === 'n1')?.nombre).toBe(cambio.nombre);
  });

  it.each(['HABILITADO', 'CERRADO'] as const)(
    'no ofrece ni admite edición de un descendiente %s',
    async (estado) => {
      api.registros[2]!.estado = estado;
      const { wrapper, store } = await abrir();
      const detalle = await detalleDe(wrapper, 2);
      expect(detalle.findAll('footer button').some((b) => b.text() === 'Editar')).toBe(false);
      detalle.vm.$emit('editar');
      await flushPromises();
      expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
      expect(await store.editar('n2', cambio)).toBe(false);
      expect(api.patch).not.toHaveBeenCalled();
    },
  );

  it('conserva el permiso actual de editar un padre borrador con un descendiente habilitado', async () => {
    api.registros[2]!.estado = 'HABILITADO';
    const { wrapper } = await abrir();
    const formulario = await editar(wrapper, 1);
    await formulario.get('#entregable-descripcion').setValue('Descripción revisada');
    await formulario.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledTimes(1);
    expect(api.registros[2]!.estado).toBe('HABILITADO');
  });
});

async function solicitarEliminacion(wrapper: VueWrapper, indice = 4) {
  const detalle = await detalleDe(wrapper, indice);
  detalle.vm.$emit('eliminar');
  await flushPromises();
  return wrapper.getComponent(EntregableEliminarConfirmacion);
}

describe('Eliminación de descendientes usando 3C', () => {
  it('confirma el contexto antes de DELETE y cancelar regresa al mismo detalle', async () => {
    const { wrapper } = await abrir();
    const confirmacion = await solicitarEliminacion(wrapper);
    expect(confirmacion.text()).toContain('Nodo 5');
    expect(confirmacion.text()).toContain('Nivel 5 · Padre: Nodo 4');
    expect(confirmacion.text()).toContain('Periodo 1');
    expect(confirmacion.text()).toContain('borrado lógico');
    expect(confirmacion.props('ruta')).toHaveLength(5);
    expect(api.eliminar).not.toHaveBeenCalled();
    await boton(confirmacion, 'Cancelar').trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).props('entregable').id).toBe('n4');
    expect(api.eliminar).not.toHaveBeenCalled();
    expect(
      api.registros.every(
        (item) => item.fechaEliminacion === null || item.fechaEliminacion === undefined,
      ),
    ).toBe(true);
  });

  it('elimina solo la hoja, conserva las ramas y vuelve al padre con resumen actualizado', async () => {
    const { wrapper, store, router } = await abrir();
    const originales = structuredClone(api.registros.slice(0, 4));
    const confirmacion = await solicitarEliminacion(wrapper);
    const resumenSpy = vi.spyOn(entregablesService, 'obtenerResumen');
    await boton(confirmacion, 'Confirmar eliminación').trigger('click');
    await flushPromises();
    expect(api.eliminar).toHaveBeenCalledExactlyOnceWith('/entregable/n4');
    expect(api.registros[4]!.fechaEliminacion).toBeTruthy();
    expect(api.registros.slice(0, 4)).toEqual(originales);
    expect(store.entregables.map((item) => item.id)).toEqual(['n0', 'n1', 'n2', 'n3']);
    expect(new Set(store.entregables.map((item) => item.id)).size).toBe(4);
    const detalle = wrapper.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n3');
    expect(detalle.props('ruta')).toHaveLength(4);
    expect(detalle.text()).toContain('Hijos directos (0)');
    expect(wrapper.find('[data-nodo-id="n4"]').exists()).toBe(false);
    expect(wrapper.find('[data-nodo-id="n3"]').exists()).toBe(true);
    expect(resumenSpy).toHaveBeenCalledExactlyOnceWith('asignacion-a', 'periodo-abierto');
    expect(wrapper.findAll('.ponderaciones-resumen__segmento')).toHaveLength(1);
    expect(store.resumen?.totalPesoPadres).toBe(3);
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
    expect(wrapper.text()).toContain('Periodo 1');
  });

  it.each([
    [403, 'No tiene permiso para eliminar'],
    [404, 'Entregable no encontrado'],
    [409, 'No se puede eliminar el entregable: existen evidencias asociadas'],
  ])('conserva la hoja y explica el error HTTP %s', async (status, mensaje) => {
    const { wrapper, store } = await abrir();
    const anteriores = store.entregables.map((item) => ({ ...item }));
    const confirmacion = await solicitarEliminacion(wrapper);
    api.eliminar.mockRejectedValueOnce(errorHttp(Number(status), String(mensaje)));
    await boton(confirmacion, 'Confirmar eliminación').trigger('click');
    await flushPromises();
    expect(confirmacion.text()).toContain(mensaje);
    expect(store.entregables).toEqual(anteriores);
    expect(
      api.registros.every(
        (item) => item.fechaEliminacion === null || item.fechaEliminacion === undefined,
      ),
    ).toBe(true);
    expect(api.eliminar).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-nodo-id="n4"]').exists()).toBe(true);
  });

  it('respeta el rechazo del servidor por hijos activos sin borrar la rama recursivamente', async () => {
    const { wrapper, store } = await abrir();
    const anteriores = store.entregables.map((item) => ({ ...item }));
    const confirmacion = await solicitarEliminacion(wrapper, 1);
    const mensaje =
      'No se puede eliminar el entregable: existen sub-entregables activos vinculados';
    api.eliminar.mockRejectedValueOnce(errorHttp(409, mensaje));
    await boton(confirmacion, 'Confirmar eliminación').trigger('click');
    await flushPromises();
    expect(confirmacion.text()).toContain(mensaje);
    expect(api.eliminar).toHaveBeenCalledExactlyOnceWith('/entregable/n1');
    expect(store.entregables).toEqual(anteriores);
    await boton(confirmacion, 'Cancelar').trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).props('hijos')).toHaveLength(1);
  });

  it('espera DELETE sin retirar el nodo ni enviar una segunda petición', async () => {
    const { wrapper, store } = await abrir();
    const confirmacion = await solicitarEliminacion(wrapper);
    const original = api.eliminar.getMockImplementation()!;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    api.eliminar.mockImplementationOnce(async (url, config) => {
      await espera;
      return original(url, config);
    });
    confirmacion.vm.$emit('confirmar');
    confirmacion.vm.$emit('confirmar');
    await flushPromises();
    expect(api.eliminar).toHaveBeenCalledTimes(1);
    expect(store.entregables).toHaveLength(5);
    expect(boton(confirmacion, 'Cancelar').attributes('disabled')).toBeDefined();
    terminar();
    await flushPromises();
    expect(store.entregables).toHaveLength(4);
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
  });

  it('no vuelve a ejecutar DELETE si falla el resumen posterior; reintenta solo lecturas', async () => {
    const { wrapper, store } = await abrir();
    const confirmacion = await solicitarEliminacion(wrapper);
    vi.spyOn(entregablesService, 'obtenerResumen').mockRejectedValueOnce(
      new Error('Resumen no disponible'),
    );
    await boton(confirmacion, 'Confirmar eliminación').trigger('click');
    await flushPromises();
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(store.entregables).toHaveLength(4);
    expect(wrapper.getComponent(EntregableDetalle).props('entregable').id).toBe('n3');
    expect(wrapper.text()).toContain('Resumen no disponible');
    expect(await store.actualizarListado()).toBe(true);
    expect(store.errorResumen).toBeNull();
    expect(api.eliminar).toHaveBeenCalledTimes(1);
    expect(store.entregables).toHaveLength(4);
  });

  it.each(['HABILITADO', 'CERRADO'] as const)('no elimina un descendiente %s', async (estado) => {
    api.registros[4]!.estado = estado;
    const { wrapper, store } = await abrir();
    const detalle = await detalleDe(wrapper, 4);
    expect(detalle.findAll('footer button').some((b) => b.text() === 'Eliminar')).toBe(false);
    detalle.vm.$emit('eliminar');
    await flushPromises();
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(await store.eliminar('n4')).toBe(false);
    expect(api.eliminar).not.toHaveBeenCalled();
  });

  it('mantiene descendientes en consulta cuando Periodo 1 está cerrado', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    const { wrapper, store } = await abrir();
    const detalle = await detalleDe(wrapper, 4);
    expect(detalle.findAll('footer button').map((b) => b.text())).toEqual(['Cerrar']);
    detalle.vm.$emit('editar');
    detalle.vm.$emit('eliminar');
    await flushPromises();
    expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(await store.editar('n4', cambio)).toBe(false);
    expect(await store.eliminar('n4')).toBe(false);
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.eliminar).not.toHaveBeenCalled();
    expect(detalle.text()).toContain('Periodo 1 · Cerrado');
  });

  it('una respuesta DELETE tardía no abre un padre ni mezcla datos en otro curso', async () => {
    const { wrapper, store, router } = await abrir();
    const confirmacion = await solicitarEliminacion(wrapper);
    const original = api.eliminar.getMockImplementation()!;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    api.eliminar.mockImplementationOnce(async (url, config) => {
      await espera;
      return original(url, config);
    });
    confirmacion.vm.$emit('confirmar');
    await flushPromises();
    await router.push('/cursos/asignacion-b');
    await flushPromises();
    terminar();
    await flushPromises();
    expect(store.entregables).toHaveLength(0);
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(false);
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(api.eliminar).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-b');
  });
});
