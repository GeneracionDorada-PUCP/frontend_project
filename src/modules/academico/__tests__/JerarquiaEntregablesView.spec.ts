import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
let wrapper: VueWrapper | undefined;
beforeEach(() => {
  vi.restoreAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
  api = instalarApiEntregablesPrueba();
  for (let i = 0; i < 5; i++)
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
  it('abre el detalle del quinto nivel y navega al padre, a la raíz y a sus hijos sin cambiar rutas', async () => {
    const vista = await abrir();
    for (let i = 0; i < 4; i++)
      await vista.get(`[aria-label="Expandir Nivel ${i + 1}"]`).trigger('click');
    await vista.get('[data-nodo-id="n4"]').get('button').trigger('click');
    let detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('ruta')).toHaveLength(5);
    expect(detalle.text()).toContain('Descripción 5');
    expect(detalle.text()).toContain('10/11/2026');
    expect(detalle.get('[aria-current="page"]').text()).toBe('Nivel 5');
    await detalle
      .findAll('button')
      .find((b) => b.text() === 'Volver a Nivel 4')!
      .trigger('click');
    detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n3');
    expect(detalle.props('hijos')?.map((h: { id: string }) => h.id)).toEqual(['n4']);
    await detalle.get('nav button').trigger('click');
    detalle = vista.getComponent(EntregableDetalle);
    expect(detalle.props('entregable').id).toBe('n0');
    await detalle
      .findAll('button')
      .find((b) => b.text() === 'Nivel 2')!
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

  it('conserva la barra 3A, su fórmula y la reponderación solo de raíces al expandir descendientes', async () => {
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
      .find((b) => b.text() === 'Configurar ponderaciones')!
      .trigger('click');
    expect(
      vista
        .getComponent(EntregablePonderaciones)
        .props('entregables')
        .map((e: { id: string }) => e.id),
    ).toEqual(['n0', 'otra']);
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
