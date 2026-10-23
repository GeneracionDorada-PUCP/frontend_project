import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RegistroEntregablesView from '../views/RegistroEntregablesView.vue';
import CalificacionesView from '../views/CalificacionesView.vue';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import { calificacionesService } from '../services/calificacionesService';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { DetalleCalificaciones } from '../types/Calificaciones';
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
const detalle: DetalleCalificaciones = {
  entregable: {
    id: 'evaluacion',
    titulo: 'evaluacion',
    fechaLimite: '2026-04-01',
    peso: 3,
    competencia: null,
  },
  curso: 'Biología',
  seccion: '3 A',
  anio: 2026,
  configuracion: { tipoRegistro: 'CUANTITATIVO', minimo: 0, maximo: 20, niveles: [] },
  estudiantes: [
    {
      matriculaId: 'matricula',
      codigo: 'E001',
      nombre: 'Estudiante',
      nota: 15,
      nivel: null,
      estado: 'CALIFICADA',
    },
  ],
};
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
async function abrirNotas(pinia = createPinia()) {
  useAuthStore(pinia).usuario = {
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
  vi.spyOn(calificacionesService, 'obtener').mockResolvedValue(detalle);
  const guardar = vi
    .spyOn(calificacionesService, 'guardar')
    .mockResolvedValue({ mensaje: 'Guardado', guardados: 1 });
  const wrapper = mount(CalificacionesView, { global: { plugins: [pinia] } });
  montados.push(wrapper);
  await flushPromises();
  await wrapper
    .findAll('button')
    .find((b) => b.text() === 'Ver entregables')!
    .trigger('click');
  await flushPromises();
  return { wrapper, guardar };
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
    const pinia = createPinia();
    const ac09 = await abrirAc09(pinia);
    const notas = await abrirNotas(pinia);
    expect(ac09.wrapper.get('#periodo-entregables').text()).toContain('Periodo 1');
    expect(notas.wrapper.text()).toContain('Periodo 1');
    expect(ac09.wrapper.find('[role="combobox"]').exists()).toBe(false);
    expect(notas.wrapper.find('[role="combobox"]').exists()).toBe(false);
    expect(ac09.store.entregables.map((e) => e.id)).toEqual(['evaluacion', 'borrador', 'cerrado']);
    expect(notas.wrapper.findAll('.entregable-card h3').map((e) => e.text())).toEqual([
      'evaluacion',
      'cerrado',
    ]);
    expect(ac09.wrapper.text()).toContain('Nota Final = (3*E1 + 3*E2 + 3*E3) / 9');
    expect(api.get).toHaveBeenCalledWith('/entregable', {
      params: { asignacionCursoId: 'asignacion-a', periodoAcademicoId: 'periodo-abierto' },
    });
    await ac09.router.push('/cursos/asignacion-b');
    await flushPromises();
    expect(ac09.store.entregables.map((e) => e.id)).toEqual(['otro-curso']);
  });

  it('con Periodo 1 cerrado y 4 abierto mantiene consulta y bloquea todas las escrituras', async () => {
    api.periodos[0]!.estado = 'CERRADO';
    api.periodos.push({ ...api.periodos[0]!, id: 'periodo-4', orden: 4, estado: 'ABIERTO' });
    api.registros.push(
      registro('evaluacion'),
      registro('borrador', 'BORRADOR'),
      registro('no-mezclar', 'HABILITADO', 'periodo-4'),
    );
    const ac09 = await abrirAc09();
    expect(ac09.wrapper.text()).toContain('Periodo 1 cerrado');
    expect(
      ac09.wrapper
        .findAll('button')
        .find((b) => b.text() === 'Crear entregable')!
        .attributes('disabled'),
    ).toBeDefined();
    expect(
      ac09.wrapper.findAll('button').some((b) => b.text() === 'Editar' || b.text() === 'Eliminar'),
    ).toBe(false);
    expect(
      await ac09.store.editar('borrador', {
        nombre: 'Cambio',
        descripcion: 'Cambio',
        fechaLimite: null,
      }),
    ).toBe(false);
    expect(await ac09.store.eliminar('borrador')).toBe(false);
    const notas = await abrirNotas();
    await notas.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Consultar notas')!
      .trigger('click');
    await flushPromises();
    expect(
      notas.wrapper.get('input[aria-label="Nota de Estudiante"]').attributes('disabled'),
    ).toBeDefined();
    expect(notas.wrapper.find('[title="Eliminar resultado"]').exists()).toBe(false);
    const guardar = notas.wrapper.findAll('button').find((b) => b.text() === 'Guardar notas')!;
    expect(guardar.attributes('disabled')).toBeDefined();
    await guardar.trigger('click');
    expect(notas.guardar).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.eliminar).not.toHaveBeenCalled();
  });

  it('guarda notas autorizadas con Periodo 1 abierto y reconsulta ese mismo periodo', async () => {
    api.registros.push(registro('evaluacion'));
    const notas = await abrirNotas();
    await notas.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Registrar notas')!
      .trigger('click');
    await flushPromises();
    await notas.wrapper.get('input[aria-label="Nota de Estudiante"]').setValue('18');
    await notas.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Guardar notas')!
      .trigger('click');
    await flushPromises();
    expect(notas.guardar).toHaveBeenCalledWith(
      'evaluacion',
      [{ matriculaId: 'matricula', nota: 18 }],
      [],
    );
    expect(api.get).toHaveBeenLastCalledWith('/entregable', {
      params: { asignacionCursoId: 'asignacion-a', periodoAcademicoId: 'periodo-abierto' },
    });
  });

  it('detecta un cierre reciente antes de enviar notas', async () => {
    api.registros.push(registro('evaluacion'));
    const notas = await abrirNotas();
    await notas.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Registrar notas')!
      .trigger('click');
    await flushPromises();
    api.periodos[0]!.estado = 'CERRADO';
    await notas.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Guardar notas')!
      .trigger('click');
    await flushPromises();
    expect(notas.guardar).not.toHaveBeenCalled();
    expect(notas.wrapper.text()).toContain('Periodo 1 cerrado');
  });

  it('mantiene en consulta un entregable CERRADO aunque el periodo esté abierto', async () => {
    api.registros.push(registro('evaluacion', 'CERRADO'));
    const notas = await abrirNotas();
    await notas.wrapper
      .findAll('button')
      .find((b) => b.text() === 'Consultar notas')!
      .trigger('click');
    await flushPromises();
    expect(
      notas.wrapper.get('input[aria-label="Nota de Estudiante"]').attributes('disabled'),
    ).toBeDefined();
    expect(notas.guardar).not.toHaveBeenCalled();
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
