import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { EntregableApiDto } from '../types/EntregablesApi';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
const montados: VueWrapper[] = [];
beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
  api = instalarApiEntregablesPrueba();
});
afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  vi.restoreAllMocks();
});
function registro(
  id: string,
  estado: EntregableApiDto['estado'] = 'HABILITADO',
  periodo = 'periodo-abierto',
): EntregableApiDto {
  return {
    id,
    titulo: id,
    descripcion: 'Indicaciones',
    asignacionCursoId: 'asignacion-a',
    periodoAcademicoId: periodo,
    entregablePadreId: null,
    competenciaId: null,
    estado,
    pesoComponente: 3,
    fechaLimite: null,
  };
}
async function abrirAc09(pinia = createPinia()) {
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
  return { wrapper, router, store: useEntregablesStore(pinia) };
}
describe('Resolución única por año y configuración real', () => {
  it('obtiene el ID del Periodo 1 del año y habilita solo si está inequívocamente abierto', async () => {
    api.periodos.push({
      ...api.periodos[0]!,
      id: 'otro-anio',
      anioEscolarId: 'otro',
      estado: 'ABIERTO',
    });
    expect(await periodoAcademicoService.obtenerContexto('anio-prueba', 'ACTIVO')).toMatchObject({
      periodo: { id: 'periodo-abierto', orden: 1 },
      puedeEditar: true,
      aviso: null,
    });
  });
  it('no sustituye el Periodo 1 cerrado por el Periodo 4 abierto', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    api.periodos.push({ ...api.periodos[0]!, id: 'periodo-4', orden: 4, estado: 'ABIERTO' });
    expect(await periodoAcademicoService.obtenerContexto('anio-prueba', 'ACTIVO')).toMatchObject({
      periodo: { id: 'periodo-abierto', estado: 'CERRADO' },
      puedeEditar: false,
      aviso: expect.stringContaining('Periodo 1 cerrado'),
    });
  });
  it.each(['POR_ABRIR', 'CERRADO'])('impide editar con año %s', async (estado) => {
    expect((await periodoAcademicoService.obtenerContexto('anio-prueba', estado)).puedeEditar).toBe(
      false,
    );
  });
  it('rechaza Periodo 1 ausente o ambiguo sin inventar un ID', async () => {
    api.periodos[0]!.orden = 4;
    await expect(periodoAcademicoService.obtenerContexto('anio-prueba', 'ACTIVO')).rejects.toThrow(
      'No se puede identificar',
    );
    api.periodos[0]!.orden = 1;
    api.periodos.push({ ...api.periodos[0]!, id: 'duplicado' });
    await expect(periodoAcademicoService.obtenerContexto('anio-prueba', 'ACTIVO')).rejects.toThrow(
      'No se puede identificar',
    );
  });
  it('no habilita escrituras si aparecen dos periodos abiertos', async () => {
    api.periodos.push({ ...api.periodos[0]!, id: 'periodo-4', orden: 4 });
    expect(
      (await periodoAcademicoService.obtenerContexto('anio-prueba', 'ACTIVO')).puedeEditar,
    ).toBe(false);
  });
});

describe('AC09, AC10 y Notas en el mismo periodo', () => {
  it('selecciona el periodo ABIERTO al entrar desde Mis cursos', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    api.periodos.push({ ...api.periodos[0]!, id: 'periodo-2', orden: 2, estado: 'ABIERTO' });

    const ac09 = await abrirAc09();

    expect(ac09.wrapper.get('#periodo-entregables').text()).toContain('Periodo 2');
    expect(ac09.store.entregables.every((item) => item.periodoAcademicoId === 'periodo-2')).toBe(
      true,
    );
  });

  it('muestran Periodo 1 sin selector y aíslan entregables de otros periodos y cursos', async () => {
    api.periodos.push({ ...api.periodos[0]!, id: 'periodo-4', orden: 4, estado: 'CERRADO' });
    api.registros.push(
      registro('evaluacion'),
      registro('borrador', 'BORRADOR'),
      registro('cerrado', 'CERRADO'),
      registro('fuera-periodo', 'HABILITADO', 'periodo-4'),
      { ...registro('otro-curso'), asignacionCursoId: 'asignacion-b' },
      { ...registro('eliminado'), fechaEliminacion: '2026-10-22' },
    );
    const ac09 = await abrirAc09(createPinia());
    expect(ac09.wrapper.get('#periodo-entregables').text()).toContain('Periodo 1');
    expect(ac09.wrapper.find('[role="combobox"]').exists()).toBe(false);
    expect(ac09.store.entregables.map((e) => e.id)).toEqual(['evaluacion', 'borrador', 'cerrado']);
    expect(ac09.wrapper.text()).toContain('Nota Final = (3*E1 + 3*E2 + 3*E3) / 9');
    expect(api.get).toHaveBeenCalledWith('/entregable', {
      params: { asignacionCursoId: 'asignacion-a', periodoAcademicoId: 'periodo-abierto' },
    });
    await ac09.router.push('/cursos/asignacion-b');
    await flushPromises();
    expect(ac09.store.entregables.map((e) => e.id)).toEqual(['otro-curso']);
  });

  it('selecciona el Periodo 4 abierto cuando el Periodo 1 está cerrado', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    api.periodos.push({ ...api.periodos[0]!, id: 'periodo-4', orden: 4, estado: 'ABIERTO' });
    api.registros.push(
      registro('evaluacion'),
      registro('borrador', 'BORRADOR'),
      registro('no-mezclar', 'HABILITADO', 'periodo-4'),
    );
    const ac09 = await abrirAc09();
    expect(ac09.wrapper.text()).toContain('Periodo 4 · Abierto');
    expect(ac09.store.entregables.map((e) => e.id)).toEqual(['no-mezclar']);
    expect(api.get).toHaveBeenCalledWith('/entregable', {
      params: { asignacionCursoId: 'asignacion-a', periodoAcademicoId: 'periodo-4' },
    });
  });

  it('conserva los registros de todos los estados al recargar el contexto compartido', async () => {
    api.registros.push(
      registro('anterior', 'HABILITADO'),
      registro('nuevo', 'BORRADOR'),
      registro('cerrado', 'CERRADO'),
    );
    const ac09 = await abrirAc09();
    expect(await ac09.store.actualizarListado()).toBe(true);
    expect(ac09.store.entregables.map((item) => item.id)).toEqual(['anterior', 'nuevo', 'cerrado']);
    expect(ac09.wrapper.findAll('.ponderaciones-resumen__segmento')).toHaveLength(3);
  });

  it('con año cerrado conserva el estado real del periodo y bloquea escrituras en el store', async () => {
    api.asignaciones.forEach((item) => {
      item.anioEscolar.estado = 'CERRADO';
    });
    api.registros.push(registro('borrador', 'BORRADOR'));
    const ac09 = await abrirAc09();
    expect(ac09.wrapper.get('#periodo-entregables').text()).toContain('Abierto');
    expect(ac09.wrapper.text()).toContain('El año escolar no está activo');
    expect(
      await ac09.store.editar('borrador', {
        nombre: 'Cambio',
        descripcion: 'Cambio',
        fechaLimite: null,
      }),
    ).toBe(false);
    expect(
      await ac09.store.reponderar({
        asignacionCursoId: 'asignacion-a',
        periodoAcademicoId: 'periodo-abierto',
        ponderaciones: [{ entregableId: 'borrador', peso: 4 }],
      }),
    ).toBe(false);
    expect(api.patch).not.toHaveBeenCalled();
  });
});
