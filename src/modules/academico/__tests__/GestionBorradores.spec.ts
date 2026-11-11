import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregableTarjeta from '../components/entregables/EntregableTarjeta.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableEliminarConfirmacion from '../components/entregables/EntregableEliminarConfirmacion.vue';
import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { EntregableApiDto } from '../types/EntregablesApi';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

const original: EntregableApiDto = {
  id: 'borrador-pedagogico',
  asignacionCursoId: 'asignacion-a',
  periodoAcademicoId: 'periodo-abierto',
  entregablePadreId: null,
  titulo: 'Investigación original',
  descripcion: 'Indicaciones originales',
  fechaLimite: '2026-11-10T00:00:00.000Z',
  pesoComponente: 7,
  estado: 'BORRADOR',
};
let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const desmontar: Array<() => void> = [];
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
});
beforeEach(() => {
  vi.restoreAllMocks();
  api = instalarApiEntregablesPrueba();
  api.registros.push(structuredClone(original));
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
      { path: '/cursos/:asignacionCursoId', component: RegistroEntregablesView },
    ],
  });
  await router.push('/cursos/asignacion-a');
  const wrapper = mount(RegistroEntregablesView, { global: { plugins: [pinia, router] } });
  desmontar.push(() => wrapper.unmount());
  await flushPromises();
  return { wrapper, router, store: useEntregablesStore() };
}
function boton(wrapper: Pick<VueWrapper, 'findAll'>, texto: string) {
  const encontrado = wrapper.findAll('button').find((item) => item.text() === texto);
  if (!encontrado) {
    throw new Error(`No se encontró el botón ${texto}`);
  }
  return encontrado;
}
async function editar(wrapper: VueWrapper) {
  await boton(wrapper, 'Editar').trigger('click');
  return wrapper.getComponent(EntregableFormulario);
}
function errorHttp(status: number, message: string) {
  return new AxiosError('Error HTTP', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Error',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { message },
  });
}

describe('3C.1: edición pedagógica de borradores', () => {
  it.each(['BORRADOR', 'HABILITADO', 'CERRADO'] as const)(
    'ofrece Editar solamente para BORRADOR (%s)',
    async (estado) => {
      api.registros[0]!.estado = estado;
      const { wrapper } = await abrir();
      expect(wrapper.findAll('button').some((item) => item.text() === 'Editar')).toBe(
        estado === 'BORRADOR',
      );
    },
  );

  it.each(['HABILITADO', 'CERRADO'] as const)(
    'no permite editar un entregable %s',
    async (estado) => {
      api.registros[0]!.estado = estado;
      const { wrapper, store } = await abrir();
      wrapper.getComponent(EntregableTarjeta).vm.$emit('editar', store.entregables[0]);
      await flushPromises();
      expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
      expect(
        await store.editar(original.id, {
          nombre: 'Cambio',
          descripcion: 'Cambio',
          fechaLimite: null,
        }),
      ).toBe(false);
      expect(api.patch).not.toHaveBeenCalled();
    },
  );

  it('precarga datos y fecha ISO, mantiene el peso como lectura y valida descripción obligatoria', async () => {
    const { wrapper } = await abrir();
    const formulario = await editar(wrapper);
    expect(formulario.get('h2').text()).toBe('Editar entregable');
    expect(formulario.get<HTMLInputElement>('#entregable-nombre').element.value).toBe(
      original.titulo,
    );
    expect(formulario.get<HTMLTextAreaElement>('#entregable-descripcion').element.value).toBe(
      original.descripcion,
    );
    expect(formulario.get<HTMLInputElement>('#entregable-fecha').element.value).toBe('2026-11-10');
    expect(formulario.text()).toContain('Peso relativo actual');
    expect(formulario.get('.campos-dobles strong').text()).toBe('7');
    expect(formulario.findAll('input')).toHaveLength(2);
    expect(boton(formulario, 'Guardar cambios').exists()).toBe(true);
    await formulario.get('#entregable-descripcion').setValue('  ');
    await formulario.get('form').trigger('submit');
    expect(formulario.text()).toContain('Ingresa la descripción del entregable.');
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('cancelar no persiste y permite recuperar los valores locales al reabrir', async () => {
    const { wrapper, store } = await abrir();
    const antes = structuredClone(store.entregables.map((item) => ({ ...item })));
    const formulario = await editar(wrapper);
    await formulario.get('#entregable-nombre').setValue('Edición sin guardar');
    await boton(formulario, 'Cancelar').trigger('click');
    expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
    expect(store.entregables).toEqual(antes);
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.registros[0]).toEqual(original);
    const reabierto = await editar(wrapper);
    expect(reabierto.get<HTMLInputElement>('#entregable-nombre').element.value).toBe(
      'Edición sin guardar',
    );
  });

  it('envía solo datos pedagógicos al ID correcto y actualiza tarjeta, detalle y resumen del servidor', async () => {
    const { wrapper, router, store } = await abrir();
    const formula = store.resumen!.formulaTexto;
    const formulario = await editar(wrapper);
    await formulario.get('#entregable-nombre').setValue('  Investigación revisada  ');
    await formulario.get('#entregable-descripcion').setValue('  Nuevas indicaciones  ');
    await formulario.get('#entregable-fecha').setValue('2026-11-15');
    await formulario.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`/entregable/${original.id}`, {
      titulo: 'Investigación revisada',
      descripcion: 'Nuevas indicaciones',
      fechaLimite: '2026-11-15',
    });
    expect(store.entregables[0]).toMatchObject({
      id: original.id,
      estado: 'BORRADOR',
      peso: 7,
      nombre: 'Investigación revisada',
    });
    expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
    expect(wrapper.get('.entregable-tarjeta').text()).toContain('Investigación revisada');
    expect(wrapper.get('.ponderaciones-resumen__lista').text()).toContain('Investigación revisada');
    expect(store.resumen!.formulaTexto).toBe(formula);
    expect(store.resumen!.totalPesoPadres).toBe(7);
    await boton(wrapper, 'Ver detalle').trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).text()).toContain('Nuevas indicaciones');
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
    const recargado = await abrir();
    expect(recargado.store.entregables[0]).toMatchObject({
      id: original.id,
      estado: 'BORRADOR',
      nombre: 'Investigación revisada',
    });
  });

  it('permite retirar la fecha con el alias nulo admitido por el DTO real', async () => {
    const { wrapper, store } = await abrir();
    const formulario = await editar(wrapper);
    await formulario.get('#entregable-fecha').setValue('');
    await formulario.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith(`/entregable/${original.id}`, {
      titulo: original.titulo,
      descripcion: original.descripcion,
      fecha_limite: null,
    });
    expect(api.registros[0]!.fechaLimite).toBeNull();
    expect(store.entregables[0]!.fechaLimite).toBeNull();
  });

  it.each([403, 404, 500])(
    'conserva el formulario y los datos persistidos cuando PATCH falla con %s',
    async (status) => {
      const { wrapper, store } = await abrir();
      const formulario = await editar(wrapper);
      await formulario.get('#entregable-nombre').setValue('Cambio pendiente');
      api.patch.mockRejectedValueOnce(errorHttp(status, 'No se permite esta edición'));
      await formulario.get('form').trigger('submit');
      await flushPromises();
      expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(true);
      expect(formulario.get<HTMLInputElement>('#entregable-nombre').element.value).toBe(
        'Cambio pendiente',
      );
      expect(formulario.text()).toContain(
        status === 500 ? 'Ocurrió un problema en el servidor' : 'No se permite esta edición',
      );
      expect(store.entregables[0]!.nombre).toBe(original.titulo);
      expect(api.registros[0]).toEqual(original);
      expect(boton(formulario, 'Guardar cambios').attributes('disabled')).toBeUndefined();
    },
  );

  it('espera PATCH, impide duplicados y no aplica cambios locales antes de la respuesta', async () => {
    const { wrapper, store } = await abrir();
    const formulario = await editar(wrapper);
    const implementar = entregablesService.editar;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    vi.spyOn(entregablesService, 'editar').mockImplementationOnce(async (...args) => {
      await espera;
      return implementar(...args);
    });
    await formulario.get('#entregable-nombre').setValue('Nombre confirmado');
    await formulario.get('form').trigger('submit');
    expect(store.entregables[0]!.nombre).toBe(original.titulo);
    expect(
      formulario.findAll('button').every((item) => item.attributes('disabled') !== undefined),
    ).toBe(true);
    expect(
      await store.editar(original.id, {
        nombre: 'Duplicado',
        descripcion: 'Duplicado',
        fechaLimite: null,
      }),
    ).toBe(false);
    terminar();
    await flushPromises();
    expect(api.patch).toHaveBeenCalledTimes(1);
    expect(store.entregables[0]!.nombre).toBe('Nombre confirmado');
  });

  it('ignora una respuesta tardía después de cambiar de curso', async () => {
    const { wrapper, router, store } = await abrir();
    const formulario = await editar(wrapper);
    const implementar = entregablesService.editar;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    vi.spyOn(entregablesService, 'editar').mockImplementationOnce(async (...args) => {
      await espera;
      return implementar(...args);
    });
    await formulario.get('form').trigger('submit');
    await router.push('/cursos/asignacion-b');
    await flushPromises();
    terminar();
    await flushPromises();
    expect(store.entregables).toEqual([]);
    expect(store.resumen!.asignacionCursoId).toBe('asignacion-b');
    expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
    expect(store.cargando).toBe(false);
  });
});

describe('3C.2: eliminación lógica de borradores', () => {
  it.each(['BORRADOR', 'HABILITADO', 'CERRADO'] as const)(
    'ofrece Eliminar solamente para BORRADOR (%s)',
    async (estado) => {
      api.registros[0]!.estado = estado;
      const { wrapper } = await abrir();
      expect(wrapper.findAll('button').some((item) => item.text() === 'Eliminar')).toBe(
        estado === 'BORRADOR',
      );
    },
  );

  it.each(['HABILITADO', 'CERRADO'] as const)(
    'no permite eliminar un entregable %s',
    async (estado) => {
      api.registros[0]!.estado = estado;
      const { wrapper, store } = await abrir();
      wrapper.getComponent(EntregableTarjeta).vm.$emit('eliminar', store.entregables[0]);
      await flushPromises();
      expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
      expect(await store.eliminar(original.id)).toBe(false);
      expect(api.eliminar).not.toHaveBeenCalled();
    },
  );

  it('muestra contexto y advertencia y cancela sin enviar DELETE', async () => {
    const { wrapper, store } = await abrir();
    await boton(wrapper, 'Eliminar').trigger('click');
    const confirmacion = wrapper.getComponent(EntregableEliminarConfirmacion);
    expect(confirmacion.text()).toContain(original.titulo);
    expect(confirmacion.text()).toContain('Borrador');
    expect(confirmacion.text()).toContain('Biología');
    expect(confirmacion.text()).toContain('Periodo 1');
    expect(confirmacion.text()).toContain('dejará de aparecer entre los entregables activos');
    expect(api.eliminar).not.toHaveBeenCalled();
    await boton(confirmacion, 'Cancelar').trigger('click');
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(api.eliminar).not.toHaveBeenCalled();
    expect(store.entregables).toHaveLength(1);
    expect(api.registros[0]).toEqual(original);
  });

  it('confirma una sola vez, espera DELETE y actualiza listado, contadores y resumen desde el backend', async () => {
    api.registros.push({ ...original, id: 'otro', titulo: 'Otro borrador', pesoComponente: 3 });
    const { wrapper, router, store } = await abrir();
    await wrapper.findAllComponents(EntregableTarjeta)[0]!.get('button').trigger('click');
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(true);
    wrapper.findAllComponents(EntregableTarjeta)[0]!.vm.$emit('eliminar', store.entregables[0]);
    await flushPromises();
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(false);
    const confirmacion = wrapper.getComponent(EntregableEliminarConfirmacion);
    const implementar = entregablesService.eliminar;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    vi.spyOn(entregablesService, 'eliminar').mockImplementationOnce(async (id) => {
      await espera;
      return implementar(id);
    });
    await boton(confirmacion, 'Confirmar eliminación').trigger('click');
    expect(store.entregables).toHaveLength(2);
    expect(store.resumen!.totalPesoPadres).toBe(10);
    expect(api.registros[0]!.fechaEliminacion).toBeUndefined();
    expect(
      confirmacion.findAll('button').every((item) => item.attributes('disabled') !== undefined),
    ).toBe(true);
    confirmacion.vm.$emit('confirmar');
    expect(await store.eliminar(original.id)).toBe(false);
    terminar();
    await flushPromises();
    expect(api.eliminar).toHaveBeenCalledExactlyOnceWith(`/entregable/${original.id}`);
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(false);
    expect(api.registros).toHaveLength(2);
    expect(api.registros[0]!.fechaEliminacion).toBeTruthy();
    expect(store.entregables.map((item) => item.id)).toEqual(['otro']);
    expect(wrapper.findAll('.entregable-tarjeta')).toHaveLength(1);
    expect(wrapper.findAll('.ponderaciones-resumen__segmento')).toHaveLength(1);
    expect(
      wrapper.findAll('.ponderaciones-resumen__totales dd').map((item) => item.text()),
    ).toEqual(['3', '1']);
    expect(store.resumen).toEqual(api.resumen('asignacion-a', 'periodo-abierto'));
    expect(api.get).toHaveBeenCalledWith(
      '/entregable/asignacion/asignacion-a/periodo/periodo-abierto/resumen',
    );
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
    const recargado = await abrir();
    expect(recargado.store.entregables.map((item) => item.id)).toEqual(['otro']);
  });

  it.each([
    [403, 'No tiene permisos para eliminar este entregable'],
    [404, 'Entregable no encontrado o eliminado'],
    [409, 'No se puede eliminar el entregable: existen evidencias asociadas'],
    [409, 'No se puede eliminar el entregable: existen sub-entregables activos vinculados'],
    [500, 'Error interno'],
  ] as const)(
    'mantiene el entregable y muestra el error DELETE %s: %s',
    async (status, mensaje) => {
      api.registros.push({ ...original, id: 'hijo', entregablePadreId: original.id });
      const { wrapper, store } = await abrir();
      const resumenAntes = store.resumen;
      await boton(wrapper, 'Eliminar').trigger('click');
      api.eliminar.mockRejectedValueOnce(errorHttp(status, mensaje));
      const confirmacion = wrapper.getComponent(EntregableEliminarConfirmacion);
      await boton(confirmacion, 'Confirmar eliminación').trigger('click');
      await flushPromises();
      expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(true);
      expect(confirmacion.text()).toContain(
        status === 500 ? 'Ocurrió un problema en el servidor' : mensaje,
      );
      expect(wrapper.get('.entregable-tarjeta').text()).toContain(original.titulo);
      expect(store.entregables.map((item) => item.id)).toEqual([original.id, 'hijo']);
      expect(store.resumen).toEqual(resumenAntes);
      expect(api.registros).toHaveLength(2);
      expect(
        api.registros.every(
          (item) => item.fechaEliminacion === null || item.fechaEliminacion === undefined,
        ),
      ).toBe(true);
      expect(api.eliminar).toHaveBeenCalledTimes(1);
      expect(boton(confirmacion, 'Confirmar eliminación').attributes('disabled')).toBeUndefined();
    },
  );

  it('mantiene el registro y permite cancelar después de un error de red', async () => {
    const { wrapper, store } = await abrir();
    await boton(wrapper, 'Eliminar').trigger('click');
    const confirmacion = wrapper.getComponent(EntregableEliminarConfirmacion);
    api.eliminar.mockRejectedValueOnce(new AxiosError('Network Error', 'ERR_NETWORK'));
    await boton(confirmacion, 'Confirmar eliminación').trigger('click');
    await flushPromises();
    expect(confirmacion.text()).toContain('No se pudo conectar con el servidor');
    expect(store.entregables).toHaveLength(1);
    await boton(confirmacion, 'Cancelar').trigger('click');
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(wrapper.get('.entregable-tarjeta').text()).toContain(original.titulo);
    expect(api.registros[0]).toEqual(original);
  });

  it('no ofrece repetir un DELETE exitoso si falla luego el resumen', async () => {
    const { wrapper, store } = await abrir();
    await boton(wrapper, 'Eliminar').trigger('click');
    vi.spyOn(entregablesService, 'obtenerResumen').mockRejectedValueOnce(
      errorHttp(500, 'Resumen temporalmente inaccesible'),
    );
    await boton(
      wrapper.getComponent(EntregableEliminarConfirmacion),
      'Confirmar eliminación',
    ).trigger('click');
    await flushPromises();
    expect(api.eliminar).toHaveBeenCalledTimes(1);
    expect(store.entregables).toHaveLength(0);
    expect(store.resumen).toBeNull();
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
    expect(wrapper.text()).toContain('No se pudo consultar el resumen');
    expect(wrapper.text()).toContain('No hay entregables creados');
    expect(store.mensajeError).toBeNull();
  });

  it('no aplica la respuesta de DELETE al curso al que se acaba de navegar', async () => {
    const { wrapper, router, store } = await abrir();
    await boton(wrapper, 'Eliminar').trigger('click');
    const implementar = entregablesService.eliminar;
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    vi.spyOn(entregablesService, 'eliminar').mockImplementationOnce(async (id) => {
      await espera;
      return implementar(id);
    });
    await boton(
      wrapper.getComponent(EntregableEliminarConfirmacion),
      'Confirmar eliminación',
    ).trigger('click');
    await router.push('/cursos/asignacion-b');
    await flushPromises();
    terminar();
    await flushPromises();
    expect(store.resumen!.asignacionCursoId).toBe('asignacion-b');
    expect(store.entregables).toHaveLength(0);
    expect(store.cargando).toBe(false);
    expect(wrapper.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
  });
});
