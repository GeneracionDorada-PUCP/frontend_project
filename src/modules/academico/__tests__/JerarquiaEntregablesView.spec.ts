import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregableEliminarConfirmacion from '../components/entregables/EntregableEliminarConfirmacion.vue';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
let wrapper: VueWrapper | undefined;
beforeEach(() => {
  vi.restoreAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
  api = instalarApiEntregablesPrueba();
  for (let i = 0; i < 5; i++) {
    api.registros.push({
      id: `n${i}`,
      entregablePadreId: i ? `n${i - 1}` : null,
      asignacionCursoId: 'asignacion-a',
      periodoAcademicoId: 'periodo-abierto',
      titulo: `Nivel ${i + 1}`,
      descripcion: `Descripción ${i + 1}`,
      fechaLimite: '2026-11-10',
      pesoComponente: i ? 9 : 2,
      estado: 'BORRADOR',
    });
  }
  api.registros.push({
    ...api.registros[0]!,
    id: 'otra',
    titulo: 'Otra raíz',
    pesoComponente: 3,
    estado: 'HABILITADO',
  });
});
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  vi.restoreAllMocks();
});
async function abrir() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/cursos', name: 'docente-cursos-entregables', component: { template: '<div />' } },
      { path: '/cursos/:asignacionCursoId', component: RegistroEntregablesView },
    ],
  });
  await router.push('/cursos/asignacion-a');
  wrapper = mount(RegistroEntregablesView, { global: { plugins: [createPinia(), router] } });
  await flushPromises();
  return wrapper;
}

describe('Visualización jerárquica de AC09', () => {
  it('edita el hijo de la fila y conserva el padre como contexto al cancelar y guardar', async () => {
    const vista = await abrir();
    await vista
      .get('[data-nodo-id="n0"]')
      .findAll('button')
      .find((b) => b.text() === 'Ver detalle')!
      .trigger('click');
    const fila = () => vista.getComponent(EntregableDetalle).get('[data-hijo-id="n1"]');
    await fila().get('[aria-label="Editar Nivel 2"]').trigger('click');
    let formulario = vista.getComponent(EntregableFormulario);
    expect(formulario.props('ruta')?.map((n) => n.id)).toEqual(['n0', 'n1']);
    await formulario
      .findAll('button')
      .find((b) => b.text() === 'Cancelar')!
      .trigger('click');
    expect(vista.getComponent(EntregableDetalle).props('entregable').id).toBe('n0');
    expect(api.patch).not.toHaveBeenCalled();
    await fila().get('[aria-label="Editar Nivel 2"]').trigger('click');
    formulario = vista.getComponent(EntregableFormulario);
    await formulario.get('#entregable-nombre').setValue('Hijo revisado');
    await formulario.get('form').trigger('submit');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledExactlyOnceWith('/entregable/n1', {
      titulo: 'Hijo revisado',
      descripcion: 'Descripción 2',
      fechaLimite: '2026-11-10',
    });
    expect(api.registros[0]!.titulo).toBe('Nivel 1');
    expect(vista.getComponent(EntregableDetalle).props('entregable').id).toBe('n0');
    expect(fila().text()).toContain('Hijo revisado');
  });

  it('confirma la eliminación de la fila correcta y vuelve al padre sin borrar sus otras ramas', async () => {
    const vista = await abrir();
    for (let i = 0; i < 3; i++) {
      await vista.get(`[aria-label="Expandir Nivel ${i + 1}"]`).trigger('click');
    }
    await vista
      .get('[data-nodo-id="n3"]')
      .findAll('button')
      .find((b) => b.text() === 'Ver detalle')!
      .trigger('click');
    const eliminar = () =>
      vista.getComponent(EntregableDetalle).get('[aria-label="Eliminar Nivel 5"]');
    await eliminar().trigger('click');
    let confirmacion = vista.getComponent(EntregableEliminarConfirmacion);
    expect(confirmacion.props('entregable').id).toBe('n4');
    await confirmacion
      .findAll('button')
      .find((b) => b.text() === 'Cancelar')!
      .trigger('click');
    expect(vista.getComponent(EntregableDetalle).props('entregable').id).toBe('n3');
    expect(api.eliminar).not.toHaveBeenCalled();
    await eliminar().trigger('click');
    confirmacion = vista.getComponent(EntregableEliminarConfirmacion);
    await confirmacion
      .findAll('button')
      .find((b) => b.text() === 'Confirmar eliminación')!
      .trigger('click');
    await flushPromises();
    expect(api.eliminar).toHaveBeenCalledExactlyOnceWith('/entregable/n4');
    const detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n3');
    expect(detalle.text()).toContain('Es una hoja, sin hijos directos.');
    expect(
      api.registros
        .filter((n) => n.fechaEliminacion === null || n.fechaEliminacion === undefined)
        .map((n) => n.id),
    ).toEqual(['n0', 'n1', 'n2', 'n3', 'otra']);
  });

  it.each(['HABILITADO', 'CERRADO', 'ANCESTRO_PUBLICADO', 'PERIODO_CERRADO'] as const)(
    'bloquea las acciones del hijo %s sin impedir su visualización',
    async (caso) => {
      if (caso === 'ANCESTRO_PUBLICADO') {
        api.registros[0]!.estado = 'HABILITADO';
      } else if (caso === 'PERIODO_CERRADO') {
        api.periodos[0]!.estado = 'CERRADO';
      } else {
        api.registros[1]!.estado = caso;
      }
      const vista = await abrir();
      await vista
        .get('[data-nodo-id="n0"]')
        .findAll('button')
        .find((b) => b.text() === 'Ver detalle')!
        .trigger('click');
      const detalle = vista.getComponent(EntregableDetalle);
      const fila = detalle.get('[data-hijo-id="n1"]');
      expect(fila.get('[aria-label="Editar Nivel 2"]').attributes('disabled')).toBeDefined();
      expect(fila.get('[aria-label="Eliminar Nivel 2"]').attributes('disabled')).toBeDefined();
      detalle.vm.$emit('editarHijo', detalle.props('hijos')![0]);
      detalle.vm.$emit('eliminarHijo', detalle.props('hijos')![0]);
      await flushPromises();
      expect(vista.findComponent(EntregableFormulario).exists()).toBe(false);
      expect(vista.findComponent(EntregableEliminarConfirmacion).exists()).toBe(false);
      await fila.get('[aria-label="Visualizar Nivel 2"]').trigger('click');
      expect(vista.getComponent(EntregableDetalle).props('entregable').id).toBe('n1');
      expect(api.patch).not.toHaveBeenCalled();
      expect(api.eliminar).not.toHaveBeenCalled();
    },
  );

  it('abre el detalle del quinto nivel y navega al padre, a la raíz y a sus hijos sin cambiar rutas', async () => {
    const vista = await abrir();
    for (let i = 0; i < 4; i++) {
      await vista.get(`[aria-label="Expandir Nivel ${i + 1}"]`).trigger('click');
    }
    await vista.get('[data-nodo-id="n4"]').get('button').trigger('click');
    let detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('ruta')).toHaveLength(5);
    expect(detalle.text()).toContain('Descripción 5');
    expect(detalle.text()).toContain('10/11/2026');
    expect(detalle.get('[aria-current="page"]').text()).toBe('Nivel 5');
    await detalle
      .findAll('button')
      .find((b) => b.text() === 'Volver al padre')!
      .trigger('click');
    detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n3');
    expect(detalle.props('hijos')?.map((h: { id: string }) => h.id)).toEqual(['n4']);
    await detalle.get('nav button').trigger('click');
    detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n0');
    await detalle
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'Visualizar Nivel 2')!
      .trigger('click');
    expect(vista.getComponent(EntregableDetalle).props('entregable').id).toBe('n1');
    await vista
      .getComponent(EntregableDetalle)
      .findAll('button')
      .find((b) => b.text() === 'Cerrar')!
      .trigger('click');
    expect(vista.findComponent(EntregableDetalle).exists()).toBe(false);
    expect(vista.find('[data-nodo-id="n4"]').exists()).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.eliminar).not.toHaveBeenCalled();
  });

  it('conserva la barra 3A, su fórmula y permite reponderar toda la jerarquía al expandir descendientes', async () => {
    const vista = await abrir();
    const barra = () => vista.get('.ponderaciones-resumen');
    expect(barra().findAll('.ponderaciones-resumen__segmento')).toHaveLength(2);
    expect(barra().text()).toContain('Nota Final = (2*E1 + 3*E2) / 5');
    await vista.get('[aria-label="Expandir Nivel 1"]').trigger('click');
    await vista.get('[aria-label="Expandir Nivel 2"]').trigger('click');
    expect(barra().findAll('.ponderaciones-resumen__segmento')).toHaveLength(2);
    expect(barra().text()).toContain('Nota Final = (2*E1 + 3*E2) / 5');
    await vista
      .findAll('button')
      .find((b) => b.text() === 'Modificar ponderación' || b.text() === 'Configurar ponderaciones')!
      .trigger('click');
    expect(
      vista
        .getComponent(EntregablePonderaciones)
        .props('entregables')
        .map((e: { id: string }) => e.id),
    ).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'otra']);
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('muestra errores controlados para ciclos y padres ausentes conservando las raíces válidas', async () => {
    api.registros.push(
      { ...api.registros[0]!, id: 'ciclo-a', entregablePadreId: 'ciclo-b' },
      { ...api.registros[0]!, id: 'ciclo-b', entregablePadreId: 'ciclo-a' },
      { ...api.registros[0]!, id: 'huerfano', entregablePadreId: 'no-existe' },
    );
    const vista = await abrir();
    expect(vista.text()).toContain('Se detectó un ciclo');
    expect(vista.text()).toContain('padre no está disponible');
    expect(vista.findAll('[role="treeitem"]')).toHaveLength(2);
    expect(vista.find('[data-nodo-id="huerfano"]').exists()).toBe(false);
  });
});
