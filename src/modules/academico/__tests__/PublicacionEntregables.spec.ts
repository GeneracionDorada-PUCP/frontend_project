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

const original: EntregableApiDto = {
  id: 'entregable-hoja-1',
  asignacionCursoId: 'asignacion-a',
  periodoAcademicoId: 'periodo-abierto',
  entregablePadreId: null,
  titulo: 'Ensayo Crítico',
  descripcion: 'Ensayo sobre genética',
  fechaLimite: '2026-11-20T00:00:00.000Z',
  pesoComponente: 5,
  estado: 'BORRADOR',
};

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const desmontar: Array<() => void> = [];

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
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
  if (!encontrado) throw new Error(`No se encontró el botón ${texto}`);
  return encontrado;
}

describe('3E.1: Publicación de entregables hoja (Opción A)', () => {
  describe('Componente EntregablePublicarConfirmacion', () => {
    const entregablePrueba: Entregable = {
      id: 'entregable-hoja-1',
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      entregablePadreId: null,
      nombre: 'Ensayo Crítico',
      descripcion: 'Ensayo sobre genética',
      fechaLimite: '2026-11-20',
      peso: 5,
      estado: 'BORRADOR',
    };

    it('renderiza información del entregable y advertencia de irreversibilidad', () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        props: {
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: false,
          mensajeError: null,
        },
      });

      expect(wrapper.text()).toContain('Publicar entregable');
      expect(wrapper.text()).toContain('Ensayo Crítico');
      expect(wrapper.text()).toContain('Biología');
      expect(wrapper.text()).toContain('Periodo 1');
      expect(wrapper.text()).toContain('Esta acción es irreversible');
      expect(wrapper.text()).toContain('registro de calificaciones');
    });

    it('emite cancelar al hacer clic en Cancelar o en la X', async () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        props: {
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: false,
          mensajeError: null,
        },
      });

      await boton(wrapper, 'Cancelar').trigger('click');
      expect(wrapper.emitted('cancelar')).toHaveLength(1);

      await wrapper.get('button.boton-cerrar').trigger('click');
      expect(wrapper.emitted('cancelar')).toHaveLength(2);
    });

    it('emite confirmar cuando se hace clic en Confirmar publicación', async () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        props: {
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: false,
          mensajeError: null,
        },
      });

      await boton(wrapper, 'Confirmar publicación').trigger('click');
      expect(wrapper.emitted('confirmar')).toHaveLength(1);
    });

    it('deshabilita botones mientras está guardando y muestra error si existe', () => {
      const wrapper = mount(EntregablePublicarConfirmacion, {
        props: {
          entregable: entregablePrueba,
          cursoNombre: 'Biología',
          periodoNombre: 'Periodo 1',
          guardando: true,
          mensajeError: 'Error al publicar',
        },
      });

      expect(wrapper.text()).toContain('Error al publicar');
      expect(wrapper.get('button.boton-cerrar').attributes('disabled')).toBeDefined();
    });
  });

  describe('Acción en useEntregablesStore', () => {
    it('publica una hoja y actualiza el estado a HABILITADO en el store', async () => {
      const { store } = await abrir();
      expect(store.entregables[0]!.estado).toBe('BORRADOR');

      const exito = await store.publicar(original.id);
      expect(exito).toBe(true);
      expect(store.entregables[0]!.estado).toBe('HABILITADO');
      expect(api.patch).toHaveBeenCalledWith(
        `/entregable/${original.id}`,
        { estado: 'HABILITADO' },
      );
    });

    it('impide publicar si el entregable tiene hijos (no es hoja)', async () => {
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
      expect(store.mensajeError).toContain('hojas');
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
      expect(modal.text()).toContain('Publicar entregable');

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
      expect(detalle.props('puedePublicar')).toBe(true);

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
