import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregableConfirmacion from '../components/entregables/EntregableConfirmacion.vue';
import { entregablesService } from '../services/entregablesService';
import { entregablesApiService } from '../services/entregablesApiService';
import { useEntregablesStore } from '../stores/entregablesStore';
import { mapearEntregableApi } from '../utils/entregablesApiMapper';
import type { CrearEntregableApiDto, EntregableApiDto } from '../types/EntregablesApi';
import type { CrearEntregablePayload } from '../types/Entregable';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

const PADRE_ID = 'padre-real-devuelto-por-api';
const padreOriginal: EntregableApiDto = {
  id: PADRE_ID,
  asignacionCursoId: 'asignacion-a',
  periodoAcademicoId: 'periodo-abierto',
  entregablePadreId: null,
  competenciaId: null,
  titulo: 'Proyecto de investigación',
  descripcion: 'Indicaciones del proyecto',
  fechaLimite: null,
  pesoComponente: 3,
  estado: 'BORRADOR',
};
const payload: CrearEntregablePayload = {
  asignacionCursoId: padreOriginal.asignacionCursoId,
  periodoAcademicoId: padreOriginal.periodoAcademicoId,
  entregablePadreId: PADRE_ID,
  nombre: 'Marco teórico',
  descripcion: 'Revisar fuentes',
  fechaLimite: null,
  peso: 1,
};
let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const montados: VueWrapper[] = [];
beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
  api = instalarApiEntregablesPrueba();
  api.registros.push(structuredClone(padreOriginal));
});
afterEach(() => {
  montados.splice(0).forEach((wrapper) => wrapper.unmount());
  vi.restoreAllMocks();
});
function boton(wrapper: Pick<VueWrapper, 'findAll'>, texto: string) {
  const encontrado = wrapper.findAll('button').find((b) => b.text() === texto);
  if (!encontrado) {
    throw new Error(`No se encontró ${texto}`);
  }
  return encontrado;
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
  const wrapper = mount(RegistroEntregablesView, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router, store: useEntregablesStore(pinia) };
}
async function abrirDetalle(wrapper: VueWrapper, id = PADRE_ID) {
  const fila = wrapper.get(`[data-nodo-id="${id}"]`);
  await fila
    .findAll('button')
    .find((b) => b.text() === 'Ver detalle')!
    .trigger('click');
  return wrapper.getComponent(EntregableDetalle);
}
async function revisarHijo(wrapper: VueWrapper, id = PADRE_ID, peso = 1) {
  const detalle = await abrirDetalle(wrapper, id);
  await boton(detalle, 'Agregar subentregable').trigger('click');
  const formulario = wrapper.getComponent(EntregableFormulario);
  await formulario.get('#entregable-nombre').setValue(payload.nombre);
  await formulario.get('#entregable-descripcion').setValue(payload.descripcion);
  await formulario.get('#entregable-peso').setValue(String(peso));
  await formulario.get('form').trigger('submit');
  return wrapper.getComponent(EntregableConfirmacion);
}

describe('Disponibilidad y contexto de creación hija', () => {
  it('ofrece Agregar subentregable para un borrador válido y muestra su contexto fijo', async () => {
    const { wrapper } = await abrir();
    const detalle = await abrirDetalle(wrapper);
    await boton(detalle, 'Agregar subentregable').trigger('click');
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(false);
    const formulario = wrapper.getComponent(EntregableFormulario);
    expect(formulario.text()).toContain('Crear subentregable');
    expect(formulario.text()).toContain(padreOriginal.titulo);
    expect(formulario.text()).toContain('Biología');
    expect(formulario.text()).toContain('Periodo 1');
    expect(formulario.props('padre')).toMatchObject({ nombre: padreOriginal.titulo, nivelHijo: 2 });
    expect((formulario.get('#entregable-peso').element as HTMLInputElement).value).toBe('1');
    expect(formulario.findAll('select')).toHaveLength(0);
    expect(formulario.find('input[name="entregablePadreId"]').exists()).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each(['HABILITADO', 'CERRADO'] as const)(
    'no ofrece crear hijos a un padre %s',
    async (estado) => {
      api.registros[0]!.estado = estado;
      const { wrapper } = await abrir();
      expect(
        (await abrirDetalle(wrapper))
          .findAll('button')
          .some((b) => b.text() === 'Agregar subentregable'),
      ).toBe(false);
    },
  );

  it('no ofrece crear hijos cuando no se puede verificar la competencia del padre', async () => {
    api.registros[0]!.competenciaId = undefined;
    const { wrapper } = await abrir();
    expect((await abrirDetalle(wrapper)).props('puedeAgregarHijo')).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('permite crear hijos a un padre en BORRADOR aunque tenga competencia asociada', async () => {
    api.registros[0]!.competenciaId = 'competencia-asociada';
    const { wrapper } = await abrir();
    expect((await abrirDetalle(wrapper)).props('puedeAgregarHijo')).toBe(true);
  });

  it('no ofrece crear hijos durante un periodo cerrado', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    const { wrapper } = await abrir();
    expect((await abrirDetalle(wrapper)).props('puedeAgregarHijo')).toBe(false);
  });

  it('cancelar el formulario o la revisión no ejecuta POST y regresa al padre', async () => {
    const { wrapper } = await abrir();
    let detalle = await abrirDetalle(wrapper);
    await boton(detalle, 'Agregar subentregable').trigger('click');
    await boton(wrapper.getComponent(EntregableFormulario), 'Cancelar').trigger('click');
    detalle = wrapper.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe(PADRE_ID);
    await boton(detalle, 'Cerrar').trigger('click');
    const confirmacion = await revisarHijo(wrapper);
    await confirmacion.get('[aria-label="Cerrar confirmación"]').trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).props('entregable').id).toBe(PADRE_ID);
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('Persistencia y jerarquía', () => {
  it('envía el padre, curso y periodo correctos y crea un único BORRADOR confirmado', async () => {
    const { wrapper, router, store } = await abrir();
    const confirmacion = await revisarHijo(wrapper, PADRE_ID, 75);
    expect(confirmacion.props('padre')).toMatchObject({
      nombre: padreOriginal.titulo,
      nivelHijo: 2,
    });
    expect(confirmacion.text()).toContain('Borrador (BORRADOR)');
    expect(confirmacion.text()).toContain('75');
    const formulaAntes = store.resumen?.formulaTexto;
    await boton(confirmacion, 'Guardar borrador').trigger('click');
    await flushPromises();
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/entregable', {
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      entregablePadreId: PADRE_ID,
      titulo: payload.nombre,
      descripcion: payload.descripcion,
      fechaLimite: null,
      pesoComponente: 75,
      estado: 'BORRADOR',
    });
    const hijo = store.entregables.find((item) => item.entregablePadreId === PADRE_ID)!;
    expect(hijo.id).toBe(api.registros[1]!.id);
    expect(hijo.estado).toBe('BORRADOR');
    expect(hijo.peso).toBe(75);
    expect(store.entregables.filter((item) => item.id === hijo.id)).toHaveLength(1);
    expect(store.entregables.filter((item) => item.entregablePadreId === null)).toHaveLength(1);
    expect(wrapper.getComponent(EntregableDetalle).props('hijos')).toHaveLength(1);
    expect(wrapper.getComponent(EntregableDetalle).text()).toContain(payload.nombre);
    expect(wrapper.get('[data-nodo-id="' + PADRE_ID + '"]').attributes('aria-expanded')).toBe(
      'true',
    );
    expect(wrapper.find(`[data-nodo-id="${hijo.id}"]`).exists()).toBe(true);
    expect(wrapper.findAll('.ponderaciones-resumen__segmento')).toHaveLength(1);
    expect(store.resumen?.formulaTexto).toBe(formulaAntes);
    expect(router.currentRoute.value.params.asignacionCursoId).toBe('asignacion-a');
    expect(wrapper.get('#periodo-entregables').text()).toContain('Periodo 1');
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.eliminar).not.toHaveBeenCalled();
  });

  it.each([4, 5])('crea el nivel %s + 1 sin imponer un máximo de cinco', async (niveles) => {
    api.registros.length = 0;
    for (let i = 0; i < niveles; i++) {
      api.registros.push({
        ...padreOriginal,
        id: `n${i}`,
        titulo: `Nodo ${i}`,
        entregablePadreId: i ? `n${i - 1}` : null,
      });
    }
    const { wrapper, store } = await abrir();
    for (let i = 0; i < niveles - 1; i++) {
      await wrapper.get(`[aria-label="Expandir Nodo ${i}"]`).trigger('click');
    }
    const confirmacion = await revisarHijo(wrapper, `n${niveles - 1}`);
    expect(confirmacion.props('padre')?.nivelHijo).toBe(niveles + 1);
    await boton(confirmacion, 'Guardar borrador').trigger('click');
    await flushPromises();
    const hijo = store.entregables.find((item) => item.nombre === payload.nombre)!;
    expect(hijo.entregablePadreId).toBe(`n${niveles - 1}`);
    expect(wrapper.get(`[data-nodo-id="${hijo.id}"]`).attributes('aria-level')).toBe(
      String(niveles + 1),
    );
  });

  it('mantiene los datos tras un POST rechazado y permite volver a editar y reintentar', async () => {
    const { wrapper } = await abrir();
    const confirmacion = await revisarHijo(wrapper, PADRE_ID, 7);
    api.post.mockRejectedValueOnce(new Error('No se pudo guardar el borrador'));
    await boton(confirmacion, 'Guardar borrador').trigger('click');
    await flushPromises();
    expect(api.registros).toHaveLength(1);
    expect(confirmacion.text()).toContain('No se pudo guardar el borrador');
    expect(confirmacion.props('datos')).toMatchObject({
      nombre: payload.nombre,
      descripcion: payload.descripcion,
      peso: 7,
    });
    await boton(confirmacion, 'Volver a editar').trigger('click');
    const formulario = wrapper.getComponent(EntregableFormulario);
    expect((formulario.get('#entregable-nombre').element as HTMLInputElement).value).toBe(
      payload.nombre,
    );
    expect((formulario.get('#entregable-peso').element as HTMLInputElement).value).toBe('7');
    await formulario.get('form').trigger('submit');
    await boton(wrapper.getComponent(EntregableConfirmacion), 'Guardar borrador').trigger('click');
    await flushPromises();
    expect(api.registros).toHaveLength(2);
    expect(api.post).toHaveBeenCalledTimes(2);
  });

  it('dos confirmaciones rápidas no hacen dos POST y no insertan un hijo optimista', async () => {
    const { wrapper, store } = await abrir();
    const confirmacion = await revisarHijo(wrapper);
    let terminar!: () => void;
    const espera = new Promise<void>((resolve) => {
      terminar = resolve;
    });
    api.post.mockImplementationOnce(async (_url, datos) => {
      await espera;
      const creado = {
        ...(datos as CrearEntregableApiDto),
        id: 'id-confirmado',
        competenciaId: null,
      };
      api.registros.push(creado);
      return { data: creado };
    });
    confirmacion.vm.$emit('confirmar');
    confirmacion.vm.$emit('confirmar');
    await flushPromises();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(store.entregables).toHaveLength(1);
    expect(api.get.mock.calls.filter(([url]) => url === `/entregable/${PADRE_ID}`)).toHaveLength(1);
    terminar();
    await flushPromises();
    expect(store.entregables.filter((item) => item.id === 'id-confirmado')).toHaveLength(1);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('distingue POST exitoso de fallo posterior y reintenta únicamente GET sin perder el hijo', async () => {
    const { wrapper, store } = await abrir();
    const confirmacion = await revisarHijo(wrapper);
    vi.spyOn(entregablesService, 'obtenerResumen').mockRejectedValueOnce(
      new Error('Resumen no disponible'),
    );
    await boton(confirmacion, 'Guardar borrador').trigger('click');
    await flushPromises();
    expect(wrapper.findComponent(EntregableConfirmacion).exists()).toBe(false);
    expect(wrapper.findComponent(EntregableDetalle).exists()).toBe(false);
    expect(wrapper.text()).toContain('El subentregable se creó correctamente');
    expect(store.entregables).toHaveLength(2);
    vi.spyOn(entregablesService, 'listar').mockRejectedValueOnce(
      new Error('Listado no disponible'),
    );
    await boton(wrapper, 'Actualizar listado').trigger('click');
    await flushPromises();
    expect(store.entregables).toHaveLength(2);
    expect(wrapper.text()).toContain('Listado no disponible');
    await boton(wrapper, 'Actualizar listado').trigger('click');
    await flushPromises();
    expect(store.avisoRegistro).toBeNull();
    expect(store.entregables).toHaveLength(2);
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});

describe('Validaciones del store y adaptador, sin depender del botón', () => {
  async function cargarStore() {
    const store = useEntregablesStore();
    await store.cargar('asignacion-a', 'periodo-abierto', 'ABIERTO');
    return store;
  }

  it.each([
    { estado: 'HABILITADO' as const },
    { estado: 'CERRADO' as const },
    { competenciaId: undefined },
    { asignacionCursoId: 'ajena' },
    { periodoAcademicoId: 'ajeno' },
    { fechaEliminacion: '2026-10-22' },
  ])('rechaza un padre inválido %j aunque se llame directamente a registrar', async (cambio) => {
    Object.assign(api.registros[0]!, cambio);
    const store = await cargarStore();
    expect(await store.registrar(payload)).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('rechaza un periodo cerrado aunque se llame directamente al store', async () => {
    const store = useEntregablesStore();
    await store.cargar('asignacion-a', 'periodo-abierto', 'CERRADO');
    expect(await store.registrar(payload)).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([{ estado: 'HABILITADO' as const }, { fechaEliminacion: '2026-10-22' }])(
    'reconsulta y rechaza un padre que cambió después de cargar: %j',
    async (cambio) => {
      const store = await cargarStore();
      Object.assign(api.registros[0]!, cambio);
      expect(await store.registrar(payload)).toBe(false);
      expect(api.get).toHaveBeenCalledWith(`/entregable/${PADRE_ID}`);
      expect(api.post).not.toHaveBeenCalled();
    },
  );

  it('no envía POST si cambia el contexto mientras consulta al padre', async () => {
    const store = await cargarStore();
    let resolver!: (padre: ReturnType<typeof mapearEntregableApi>) => void;
    vi.spyOn(entregablesService, 'obtener').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );
    const pendiente = store.registrar(payload);
    await flushPromises(); // Espera hasta que la lectura del padre esté en curso.
    await store.cargar('asignacion-b', 'periodo-abierto', 'ABIERTO');
    resolver(mapearEntregableApi(padreOriginal));
    expect(await pendiente).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
    expect(store.entregables).toEqual([]);
  });

  it('permite pesos relativos sin exigir suma 100 entre hermanos', async () => {
    api.registros.push({
      ...padreOriginal,
      id: 'hermano',
      entregablePadreId: PADRE_ID,
      pesoComponente: 80,
    });
    const store = await cargarStore();
    expect(await store.registrar({ ...payload, peso: 75 })).toBe(true);
    expect(
      store.entregables
        .filter((item) => item.entregablePadreId === PADRE_ID)
        .map((item) => item.peso),
    ).toEqual([80, 75]);
  });

  it.each([-1, 101, Number.NaN])('el adaptador rechaza peso %s antes de POST', async (peso) => {
    await expect(entregablesApiService.registrar({ ...payload, peso }, 'BORRADOR')).rejects.toThrow(
      'peso',
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it('el adaptador conserva la competencia de lectura y descarta detalles eliminados', async () => {
    expect((await entregablesApiService.obtener(PADRE_ID)).competenciaId).toBeNull();
    api.get.mockResolvedValueOnce({ data: { ...padreOriginal, fechaEliminacion: '2026-10-22' } });
    await expect(entregablesApiService.obtener(PADRE_ID)).rejects.toThrow('no está disponible');
  });
});
