import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregablePublicarConfirmacion from '../components/entregables/EntregablePublicarConfirmacion.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import CalificacionesView from '../views/CalificacionesView.vue';
import { calificacionesService } from '../services/calificacionesService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';
import type { EntregableApiDto } from '../types/EntregablesApi';

// Capacidad mutable para probar también la defensa ante un servidor incompatible.
// El contrato vigente sin sustitución se verifica en PublicacionContratoVigente.spec.ts.
const capacidad = vi.hoisted(() => ({
  hojas: true,
  padres: true,
  motivoHojas: 'Servidor pendiente',
  motivoPadres: 'Padres pendientes',
}));
vi.mock('../services/contratoPublicacion', () => ({ contratoPublicacion: capacidad }));
let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const montados: VueWrapper[] = [];
function registro(
  id = 'raiz',
  padre: string | null = null,
  estado: EntregableApiDto['estado'] = 'BORRADOR',
): EntregableApiDto {
  return {
    id,
    entregablePadreId: padre,
    estado,
    titulo: `Actividad ${id}`,
    descripcion: 'Consigna pedagógica',
    asignacionCursoId: 'asignacion-a',
    periodoAcademicoId: 'periodo-abierto',
    competenciaId: null,
    fechaLimite: '2026-11-10',
    pesoComponente: 7,
  };
}
function errorHttp(status: number, message: string) {
  return new AxiosError('Error', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'Error',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { message },
  });
}
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
});
beforeEach(() => {
  vi.restoreAllMocks();
  capacidad.hojas = true;
  capacidad.padres = true;
  api = instalarApiEntregablesPrueba();
  api.registros.push(registro());
  const anterior = api.patch.getMockImplementation()!;
  api.patch.mockImplementation(async (url, payload, config) => {
    if ((payload as { estado?: string }).estado === 'HABILITADO') {
      const id = decodeURIComponent(url.split('/').pop()!);
      const actual = api.registros.find((e) => e.id === id)!;
      if (actual.estado !== 'BORRADOR') throw errorHttp(409, 'Estado inválido');
      actual.estado = 'HABILITADO';
      return { data: structuredClone(actual) };
    }
    return anterior(url, payload, config);
  });
});
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});
function boton(wrapper: Pick<VueWrapper, 'findAll'>, nombre: string) {
  const b = wrapper.findAll('button').find((e) => e.text() === nombre);
  if (!b) throw new Error(`Botón ausente: ${nombre}`);
  return b;
}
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
  const wrapper = mount(RegistroEntregablesView, {
    global: { plugins: [pinia, router], stubs: { teleport: true } },
  });
  montados.push(wrapper);
  await flushPromises();
  return { wrapper, router, store: useEntregablesStore() };
}
async function detalle(wrapper: VueWrapper) {
  await boton(wrapper, 'Ver detalle').trigger('click');
  return wrapper.getComponent(EntregableDetalle);
}
async function confirmar(wrapper: VueWrapper) {
  await boton(await detalle(wrapper), 'Publicar').trigger('click');
  await flushPromises();
  return wrapper.getComponent(EntregablePublicarConfirmacion);
}

describe('3E: publicación con contrato compatible simulado', () => {
  it('confirma hoja con título principal, contexto, ruta, peso, fecha y estados; persiste al recargar', async () => {
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    expect(modal.get('h2').text()).toBe('Confirmar publicación');
    expect(modal.get('[aria-current="page"]').text()).toBe('Actividad raiz');
    expect(modal.text()).toContain('Biología · 3.º Secundaria A');
    expect(modal.text()).toContain('Periodo 1');
    expect(modal.text()).toContain('Publicado');
    expect(modal.text()).toContain('2026-11-10');
    expect(modal.text()).toContain('no podrá deshacerse');
    await boton(modal, 'Confirmar publicación').trigger('click');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith('/entregable/raiz', { estado: 'HABILITADO' });
    expect(store.entregables[0]).toMatchObject({ estado: 'HABILITADO', peso: 7 });
    expect(wrapper.getComponent(EntregableDetalle).text()).toContain('Publicado');
    expect(
      wrapper
        .getComponent(EntregableDetalle)
        .findAll('footer button')
        .map((b) => b.text()),
    ).toEqual(['Cerrar']);
    await store.cargar('asignacion-a', 'periodo-abierto', 'ABIERTO');
    expect(store.entregables[0]!.estado).toBe('HABILITADO');
  });
  it('cancelar conserva Borrador y vuelve al mismo detalle sin PATCH', async () => {
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    await boton(modal, 'Cancelar').trigger('click');
    expect(wrapper.getComponent(EntregableDetalle).props('entregable').id).toBe('raiz');
    expect(store.entregables[0]!.estado).toBe('BORRADOR');
    expect(api.patch).not.toHaveBeenCalled();
  });
  it('impide doble confirmación y no actualiza antes de responder el servidor', async () => {
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    const original = entregablesService.publicar;
    let liberar!: () => void;
    const pausa = new Promise<void>((r) => {
      liberar = r;
    });
    vi.spyOn(entregablesService, 'publicar').mockImplementationOnce(async (id) => {
      await pausa;
      return original(id);
    });
    const b = boton(modal, 'Confirmar publicación');
    await b.trigger('click');
    modal.vm.$emit('confirmar');
    await flushPromises();
    expect(await store.publicar('raiz')).toBe(false);
    expect(store.entregables[0]!.estado).toBe('BORRADOR');
    liberar();
    await flushPromises();
    expect(api.patch).toHaveBeenCalledOnce();
  });
  it.each(['HABILITADO', 'CERRADO'] as const)(
    'no ofrece ni envía publicación de %s',
    async (estado) => {
      api.registros[0]!.estado = estado;
      const { wrapper, store } = await abrir();
      expect((await detalle(wrapper)).findAll('button').some((b) => b.text() === 'Publicar')).toBe(
        false,
      );
      expect(await store.publicar('raiz')).toBe(false);
      expect(api.patch).not.toHaveBeenCalled();
    },
  );
  it('bloquea periodo cerrado al abrir', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    const { store } = await abrir();
    expect(await store.publicar('raiz')).toBe(false);
    expect(api.patch).not.toHaveBeenCalled();
  });
  it('vuelve a comprobar periodo, autorización y año al confirmar', async () => {
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    api.periodos[0]!.estado = 'CERRADO';
    await boton(modal, 'Confirmar publicación').trigger('click');
    await flushPromises();
    expect(store.entregables[0]!.estado).toBe('BORRADOR');
    expect(api.patch).not.toHaveBeenCalled();
    expect(store.mensajeError).toContain('cerrado');
  });
  it.each([400, 403, 404, 409, 500])(
    'un HTTP %s conserva Borrador y explica el error',
    async (status) => {
      const { wrapper, store } = await abrir();
      const modal = await confirmar(wrapper);
      api.patch.mockRejectedValueOnce(errorHttp(status, 'Publicación rechazada'));
      await boton(modal, 'Confirmar publicación').trigger('click');
      await flushPromises();
      expect(store.entregables[0]!.estado).toBe('BORRADOR');
      expect(wrapper.findComponent(EntregablePublicarConfirmacion).exists()).toBe(true);
      expect(store.mensajeError).toBeTruthy();
    },
  );
  it('publicar padre conserva descendientes, pesos, contexto y breadcrumbs', async () => {
    api.registros.push(
      registro('hijo', 'raiz', 'HABILITADO'),
      registro('nieto', 'hijo', 'HABILITADO'),
    );
    const anteriores = structuredClone(api.registros.slice(1));
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    expect(modal.text()).toContain('2 de 2 descendientes publicados');
    await boton(modal, 'Confirmar publicación').trigger('click');
    await flushPromises();
    expect(store.entregables[0]!.estado).toBe('HABILITADO');
    expect(api.registros.slice(1)).toEqual(anteriores);
    expect(
      wrapper
        .getComponent(EntregableDetalle)
        .props('ruta')
        ?.map((e) => e.id),
    ).toEqual(['raiz']);
    expect(store.resumen!.entregables).toHaveLength(1);
  });
  it('identifica nieto BORRADOR y permite navegar hasta él', async () => {
    api.registros.push(registro('hijo', 'raiz', 'HABILITADO'), registro('nieto', 'hijo'));
    const { wrapper } = await abrir();
    const d = await detalle(wrapper);
    expect(d.find('[aria-label="Elegibilidad de publicación"]').exists()).toBe(false);
    expect(d.findAll('tbody tr')).toHaveLength(1);
    expect(boton(d, 'Publicar').attributes('disabled')).toBeDefined();
    await d.get('[aria-label="Visualizar Actividad hijo"]').trigger('click');
    await wrapper
      .getComponent(EntregableDetalle)
      .get('[aria-label="Visualizar Actividad nieto"]')
      .trigger('click');
    expect(
      wrapper
        .getComponent(EntregableDetalle)
        .props('ruta')
        ?.map((e) => e.id),
    ).toEqual(['raiz', 'hijo', 'nieto']);
  });
  it('no repite PATCH si la publicación se confirma pero falla la recarga; reintenta solo GET', async () => {
    const { store } = await abrir();
    const listar = entregablesService.listar;
    vi.spyOn(entregablesService, 'listar')
      .mockImplementationOnce(listar)
      .mockRejectedValueOnce(errorHttp(500, 'Lectura fallida'));
    expect(await store.publicar('raiz')).toBe(true);
    expect(store.entregables[0]!.estado).toBe('HABILITADO');
    expect(store.avisoPublicacion).toContain('se confirmó');
    expect(await store.publicar('raiz')).toBe(false);
    expect(api.patch).toHaveBeenCalledOnce();
    await store.actualizarListado();
    expect(api.patch).toHaveBeenCalledOnce();
    expect(store.avisoPublicacion).toBeNull();
  });
  it('una publicación tardía no mezcla datos con otro curso', async () => {
    const { store, router } = await abrir();
    const original = entregablesService.publicar;
    let liberar!: () => void;
    const pausa = new Promise<void>((r) => {
      liberar = r;
    });
    vi.spyOn(entregablesService, 'publicar').mockImplementationOnce(async (id) => {
      await pausa;
      return original(id);
    });
    const publicando = store.publicar('raiz');
    await flushPromises();
    await router.push('/cursos/asignacion-b');
    await flushPromises();
    liberar();
    await publicando;
    expect(store.entregables).toEqual([]);
  });
  it('bloquea frontend y store cuando la auditoría no permite publicar', async () => {
    capacidad.hojas = false;
    const { wrapper, store } = await abrir();
    const d = await detalle(wrapper);
    expect(boton(d, 'Publicar').attributes('disabled')).toBeDefined();
    expect(d.props('motivoPublicacion')).toBe('Servidor pendiente');
    d.vm.$emit('publicar');
    await flushPromises();
    expect(wrapper.findComponent(EntregablePublicarConfirmacion).exists()).toBe(false);
    expect(await store.publicar('raiz')).toBe(false);
    expect(api.patch).not.toHaveBeenCalled();
  });
  it('Notas ofrece la hoja publicada y excluye padre, borradores y otros periodos sin crear notas', async () => {
    const hijo = registro('hijo', 'raiz');
    api.registros[0]!.subEntregables = [structuredClone(hijo)];
    api.registros.push(hijo, registro('borrador'), {
      ...registro('otro-periodo'),
      periodoAcademicoId: 'otro',
    });
    const { store } = await abrir();
    expect(await store.publicar('hijo')).toBe(true);
    expect(await store.publicar('raiz')).toBe(true);
    useAuthStore().usuario = {
      id: 'cuenta',
      nombres: 'Docente',
      apellidoPaterno: 'Prueba',
      apellidoMaterno: null,
      correo: 'docente@example.com',
      roles: ['Docente'],
    };
    vi.spyOn(calificacionesService, 'listarDocentes').mockResolvedValue([
      {
        id: 'docente',
        activo: true,
        persona: {
          nombres: 'Docente',
          apellidoPaterno: 'Prueba',
          apellidoMaterno: null,
          correo: 'docente@example.com',
        },
      },
    ]);
    vi.spyOn(calificacionesService, 'listarAsignaciones').mockResolvedValue(api.asignaciones);
    vi.spyOn(calificacionesService, 'listarProgresoEntregables').mockResolvedValue([]);
    const guardarNotas = vi.spyOn(calificacionesService, 'guardar');
    const notas = mount(CalificacionesView);
    montados.push(notas);
    await flushPromises();
    await notas
      .findAll('button')
      .find((b) => b.text() === 'Ver entregables')!
      .trigger('click');
    await flushPromises();
    const titulos = notas.findAll('h3').map((h) => h.text());
    expect(notas.text()).toContain('Actividad hijo');
    expect(titulos.join(' ')).not.toContain('Actividad raiz');
    expect(notas.text()).not.toContain('Actividad borrador');
    expect(notas.text()).not.toContain('Actividad otro-periodo');
    expect(guardarNotas).not.toHaveBeenCalled();
  });
});

describe('3E: revalidación y confirmaciones no verificables', () => {
  it('no confirma un modal si sus datos pasan a ser incompletos', async () => {
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    store.listadoCompleto = false;
    await flushPromises();
    expect(boton(modal, 'Confirmar publicación').attributes('disabled')).toBeDefined();
    await boton(modal, 'Confirmar publicación').trigger('click');
    expect(modal.emitted('confirmar')).toBeUndefined();
  });
  it('no republica si el servidor cambió el nodo mientras estaba abierto el modal', async () => {
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    api.registros[0]!.estado = 'HABILITADO';
    await boton(modal, 'Confirmar publicación').trigger('click');
    await flushPromises();
    expect(api.patch).not.toHaveBeenCalled();
    expect(store.entregables[0]!.estado).toBe('HABILITADO');
    expect(boton(modal, 'Confirmar publicación').attributes('disabled')).toBeDefined();
  });
  it('relee todos los descendientes y detecta un nieto que pasó a borrador', async () => {
    api.registros.push(
      registro('hijo', 'raiz', 'HABILITADO'),
      registro('nieto', 'hijo', 'HABILITADO'),
    );
    const { wrapper, store } = await abrir();
    const modal = await confirmar(wrapper);
    api.registros[2]!.estado = 'BORRADOR';
    await boton(modal, 'Confirmar publicación').trigger('click');
    await flushPromises();
    expect(api.patch).not.toHaveBeenCalled();
    expect(store.mensajeError).toContain('descendientes');
    expect(modal.text()).toContain('Actividad nieto');
  });
  it.each(['sin-autorizacion', 'anio-cerrado'] as const)(
    'bloquea publicación si cambia %s',
    async (caso) => {
      const { store } = await abrir();
      if (caso === 'sin-autorizacion') api.asignaciones.splice(0);
      else api.asignaciones[0]!.anioEscolar.estado = 'CERRADO';
      expect(await store.publicar('raiz')).toBe(false);
      expect(api.patch).not.toHaveBeenCalled();
      expect(store.mensajeError).toBeTruthy();
    },
  );
});

describe('3E.3: revalidar formularios y proteger ancestros sin bloquear AC10', () => {
  it.each(['editar', 'eliminar', 'crearHijo'] as const)(
    'rechaza %s si el ancestro se publicó con el formulario abierto',
    async (operacion) => {
      api.registros.push(registro('hijo', 'raiz'));
      const { store } = await abrir();
      api.registros[0]!.estado = 'HABILITADO';
      const datos = { nombre: 'Cambio', descripcion: 'Indicaciones', fechaLimite: null };
      const resultado =
        operacion === 'editar'
          ? await store.editar('hijo', datos)
          : operacion === 'eliminar'
            ? await store.eliminar('hijo')
            : await store.registrar({
                ...datos,
                peso: 3,
                asignacionCursoId: 'asignacion-a',
                periodoAcademicoId: 'periodo-abierto',
                entregablePadreId: 'hijo',
              });
      expect(resultado).toBe(false);
      expect(api.patch).not.toHaveBeenCalled();
      expect(api.post).not.toHaveBeenCalled();
      expect(api.eliminar).not.toHaveBeenCalled();
    },
  );
  it('cierra la edición obsoleta si el nodo pasó a publicado antes de guardar', async () => {
    const { wrapper } = await abrir();
    await boton(wrapper, 'Editar').trigger('click');
    api.registros[0]!.estado = 'HABILITADO';
    const f = wrapper.getComponent(EntregableFormulario);
    await f.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch).not.toHaveBeenCalled();
    expect(wrapper.findComponent(EntregableFormulario).exists()).toBe(false);
  });
  it('AC10 sigue reponderando un publicado con total distinto de 100', async () => {
    api.registros[0]!.estado = 'HABILITADO';
    const { store } = await abrir();
    expect(
      await store.reponderar({
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        ponderaciones: [{ entregableId: 'raiz', peso: 13 }],
      }),
    ).toBe(true);
    expect(api.patch).toHaveBeenCalledExactlyOnceWith('/entregable/reponderar', {
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      items: [{ id: 'raiz', pesoComponente: 13 }],
    });
  });
  it('AC10 no escribe si el periodo se cerró en el servidor', async () => {
    const { store } = await abrir();
    api.periodos[0]!.estado = 'CERRADO';
    expect(
      await store.reponderar({
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        ponderaciones: [{ entregableId: 'raiz', peso: 13 }],
      }),
    ).toBe(false);
    expect(api.patch).not.toHaveBeenCalled();
  });
});
