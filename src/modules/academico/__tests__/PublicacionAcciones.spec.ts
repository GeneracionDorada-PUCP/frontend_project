import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';

import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableTarjeta from '../components/entregables/EntregableTarjeta.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregablePublicarConfirmacion from '../components/entregables/EntregablePublicarConfirmacion.vue';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { EntregableApiDto } from '../types/EntregablesApi';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';
import type { Entregable } from '../types/Entregable';
import { evaluarPublicacion } from '../utils/publicacionEntregables';

const original: EntregableApiDto = {
  id: 'entregable-hoja-1',
  asignacionCursoId: 'asignacion-a',
  periodoAcademicoId: 'periodo-abierto',
  entregablePadreId: null,
  competenciaId: null,
  titulo: 'Ensayo Crítico',
  descripcion: 'Ensayo sobre genética',
  fechaLimite: '2026-11-20T00:00:00.000Z',
  pesoComponente: 5,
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
  const wrapper = mount(RegistroEntregablesView, {
    global: { plugins: [pinia, router], stubs: { teleport: true } },
  });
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

describe('Integración de los accesos Publicar de tarjetas y detalle', () => {
  describe('Componente EntregablePublicarConfirmacion', () => {
    const entregablePrueba: Entregable = {
      id: 'entregable-hoja-1',
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      entregablePadreId: null,
      competenciaId: null,
      nombre: 'Ensayo Crítico',
      descripcion: 'Ensayo sobre genética',
      fechaLimite: '2026-11-20',
      peso: 5,
      estado: 'BORRADOR',
    };

    const propsPublicacion = {
      ruta: [entregablePrueba],
      seccionNombre: 'Sección A',
      compatible: true,
      motivoContrato: '',
      elegibilidad: evaluarPublicacion([entregablePrueba], entregablePrueba.id, {
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        estadoPeriodo: 'ABIERTO',
        permiteEdicion: true,
        listadoCompleto: true,
      }),
    };

    it('renderiza información del entregable y advertencia de irreversibilidad', () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        global: { stubs: { teleport: true } },
        props: {
          ...propsPublicacion,
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: false,
          mensajeError: null,
        },
      });
      desmontar.push(() => wrapper.unmount());

      expect(wrapper.get('h2').text()).toBe('Confirmar publicación');
      expect(wrapper.text().match(/Ensayo Crítico/g)).toHaveLength(1);
      expect(wrapper.text()).toContain('Ensayo Crítico');
      expect(wrapper.text()).toContain('Biología');
      expect(wrapper.text()).toContain('Periodo 1');
      expect(wrapper.text()).toContain('Esta acción no podrá deshacerse');
      expect(wrapper.text()).toContain('registro de notas');
    });

    it('emite cancelar al hacer clic en Cancelar o en la X', async () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        global: { stubs: { teleport: true } },
        props: {
          ...propsPublicacion,
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: false,
          mensajeError: null,
        },
      });
      desmontar.push(() => wrapper.unmount());

      await boton(wrapper, 'Cancelar').trigger('click');
      expect(wrapper.emitted('cancelar')).toHaveLength(1);

      await wrapper.get('button[aria-label="Cerrar"]').trigger('click');
      expect(wrapper.emitted('cancelar')).toHaveLength(2);
    });

    it('emite confirmar cuando se hace clic en Confirmar publicación', async () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        global: { stubs: { teleport: true } },
        props: {
          ...propsPublicacion,
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: false,
          mensajeError: null,
        },
      });
      desmontar.push(() => wrapper.unmount());

      await boton(wrapper, 'Confirmar publicación').trigger('click');
      expect(wrapper.emitted('confirmar')).toHaveLength(1);
    });

    it('deshabilita botones mientras está guardando y muestra error si existe', () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        global: { stubs: { teleport: true } },
        props: {
          ...propsPublicacion,
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: true,
          mensajeError: 'Error al publicar',
        },
      });
      desmontar.push(() => wrapper.unmount());

      expect(wrapper.text()).toContain('Error al publicar');
      expect(wrapper.find('button[aria-label="Cerrar"]').exists()).toBe(false);
    });
  });

  describe('Acción en useEntregablesStore', () => {
    it('publica una hoja y actualiza el estado a HABILITADO en el store', async () => {
      const { store } = await abrir();
      expect(store.entregables[0]!.estado).toBe('BORRADOR');

      const exito = await store.publicar(original.id);
      expect(exito).toBe(true);
      expect(store.entregables[0]!.estado).toBe('HABILITADO');
      expect(api.patch).toHaveBeenCalledWith(`/entregable/${original.id}`, {
        estado: 'HABILITADO',
      });
    });

    it('impide publicar padre mientras tenga descendientes BORRADOR', async () => {
      // Agregar un hijo al entregable original
      api.registros.push({
        id: 'subentregable-1',
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        entregablePadreId: original.id,
        titulo: 'Parte 1',
        descripcion: 'Detalle de la parte 1',
        fechaLimite: null,
        pesoComponente: 5,
        estado: 'BORRADOR',
      });

      const { store } = await abrir();
      const exito = await store.publicar(original.id);
      expect(exito).toBe(false);
      expect(store.mensajeError).toContain('descendientes');
    });

    it('impide publicar si el entregable ya no está en BORRADOR', async () => {
      api.registros[0]!.estado = 'HABILITADO';
      const { store } = await abrir();

      const exito = await store.publicar(original.id);
      expect(exito).toBe(false);
      expect(store.mensajeError).toContain('Borrador');
    });

    it('maneja errores del servidor propagando el mensaje al store', async () => {
      api.patch.mockRejectedValueOnce(
        new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
          status: 409,
          statusText: 'Conflict',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { message: 'El entregable no cumple con las condiciones para publicarse.' },
        }),
      );

      const { store } = await abrir();
      const exito = await store.publicar(original.id);
      expect(exito).toBe(false);
      expect(store.mensajeError).toBe(
        'El entregable no cumple con las condiciones para publicarse.',
      );
    });
  });

  describe('Integración en RegistroEntregablesView', () => {
    it('publica un padre válido desde su tarjeta mediante una sola confirmación', async () => {
      api.registros.push(
        { ...original, id: 'hijo', entregablePadreId: original.id, estado: 'HABILITADO' },
        { ...original, id: 'nieto', entregablePadreId: 'hijo', estado: 'HABILITADO' },
      );
      const descendientes = structuredClone(api.registros.slice(1));
      const { wrapper, store } = await abrir();
      const tarjeta = wrapper.findAllComponents(EntregableTarjeta)[0]!;
      expect(tarjeta.props('esHoja')).toBe(false);
      await boton(tarjeta, 'Publicar').trigger('click');
      expect(wrapper.findAllComponents(EntregablePublicarConfirmacion)).toHaveLength(1);
      const modal = wrapper.getComponent(EntregablePublicarConfirmacion);
      expect(modal.text()).toContain('2 de 2 descendientes publicados');
      expect(modal.text()).toContain('El padre no recibe notas directamente');
      await boton(modal, 'Confirmar publicación').trigger('click');
      await flushPromises();
      expect(api.patch).toHaveBeenCalledExactlyOnceWith(`/entregable/${original.id}`, {
        estado: 'HABILITADO',
      });
      expect(store.entregables.find((e) => e.id === original.id)?.estado).toBe('HABILITADO');
      expect(api.registros.slice(1)).toEqual(descendientes);
    });

    it('protege la tarjeta de un descendiente histórico bajo un ancestro publicado', async () => {
      api.registros[0]!.estado = 'HABILITADO';
      api.registros.push({ ...original, id: 'hijo', entregablePadreId: original.id });
      const { wrapper } = await abrir();
      await wrapper.get(`button[aria-label="Expandir ${original.titulo}"]`).trigger('click');
      const hijo = wrapper
        .findAllComponents(EntregableTarjeta)
        .find((c) => c.props('entregable').id === 'hijo')!;
      expect(hijo.findAll('button').some((b) => b.text() === 'Publicar')).toBe(false);
      hijo.vm.$emit('publicar', hijo.props('entregable'));
      await flushPromises();
      expect(wrapper.findComponent(EntregablePublicarConfirmacion).exists()).toBe(false);
      expect(api.patch).not.toHaveBeenCalled();
    });

    it('revalida el periodo al confirmar desde una tarjeta', async () => {
      const { wrapper, store } = await abrir();
      await boton(wrapper.findAllComponents(EntregableTarjeta)[0]!, 'Publicar').trigger('click');
      const modal = wrapper.getComponent(EntregablePublicarConfirmacion);
      api.periodos[0]!.estado = 'CERRADO';
      await boton(modal, 'Confirmar publicación').trigger('click');
      await flushPromises();
      expect(api.patch).not.toHaveBeenCalled();
      expect(store.entregables[0]!.estado).toBe('BORRADOR');
      expect(store.mensajeError).toContain('cerrado');
    });

    it('muestra el botón Publicar para entregables hoja en BORRADOR', async () => {
      const { wrapper } = await abrir();
      expect(wrapper.findAll('button').some((b) => b.text() === 'Publicar')).toBe(true);
    });

    it('no muestra el botón Publicar en entregables padre con hijos', async () => {
      // Agregar un hijo a la raíz
      api.registros.push({
        id: 'hijo-de-raiz',
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        entregablePadreId: original.id,
        titulo: 'Subentregable 1',
        descripcion: 'Descripción',
        fechaLimite: null,
        pesoComponente: 1,
        estado: 'BORRADOR',
      });

      const { wrapper } = await abrir();
      const tarjetaRaiz = wrapper.findAllComponents(EntregableTarjeta)[0]!;
      expect(tarjetaRaiz.props('esHoja')).toBe(false);
      expect(tarjetaRaiz.findAll('button').some((b) => b.text() === 'Publicar')).toBe(false);
    });

    it('abre el modal de confirmación al hacer clic en Publicar y publica exitosamente', async () => {
      const { wrapper, store } = await abrir();

      // Abrir modal de publicación
      await boton(wrapper, 'Publicar').trigger('click');
      await flushPromises();

      const modal = wrapper.findComponent(EntregablePublicarConfirmacion);
      expect(modal.exists()).toBe(true);
      expect(modal.get('h2').text()).toBe('Confirmar publicación');

      // Confirmar publicación
      await boton(modal, 'Confirmar publicación').trigger('click');
      await flushPromises();

      // Modal debe cerrarse y estado debe actualizarse
      expect(wrapper.findComponent(EntregablePublicarConfirmacion).exists()).toBe(false);
      expect(store.entregables[0]!.estado).toBe('HABILITADO');
      expect(wrapper.text()).toContain('Publicado');

      // Los botones de modificación (Editar, Eliminar, Publicar) ya no deben aparecer para este entregable
      expect(wrapper.findAll('button').some((b) => b.text() === 'Publicar')).toBe(false);
      expect(wrapper.findAll('button').some((b) => b.text() === 'Editar')).toBe(false);
      expect(wrapper.findAll('button').some((b) => b.text() === 'Eliminar')).toBe(false);
    });

    it('permite cancelar la publicación sin modificar el entregable', async () => {
      const { wrapper, store } = await abrir();

      await boton(wrapper, 'Publicar').trigger('click');
      await flushPromises();

      const modal = wrapper.getComponent(EntregablePublicarConfirmacion);
      await boton(modal, 'Cancelar').trigger('click');
      await flushPromises();

      expect(wrapper.findComponent(EntregablePublicarConfirmacion).exists()).toBe(false);
      expect(store.entregables[0]!.estado).toBe('BORRADOR');
    });

    it('permite publicar desde el modal de detalle de un entregable hoja', async () => {
      const { wrapper, store } = await abrir();

      // Abrir detalle
      await boton(wrapper, 'Ver detalle').trigger('click');
      await flushPromises();

      const detalle = wrapper.findComponent(EntregableDetalle);
      expect(detalle.exists()).toBe(true);
      expect(detalle.props('publicacion')?.elegible).toBe(true);
      expect(detalle.findAll('button').filter((b) => b.text() === 'Publicar')).toHaveLength(1);

      // Clic en Publicar dentro de detalle abre confirmación
      await boton(detalle, 'Publicar').trigger('click');
      await flushPromises();

      const modal = wrapper.findComponent(EntregablePublicarConfirmacion);
      expect(modal.exists()).toBe(true);

      // Confirmar
      await boton(modal, 'Confirmar publicación').trigger('click');
      await flushPromises();

      expect(store.entregables[0]!.estado).toBe('HABILITADO');
    });
  });
});
