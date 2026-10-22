import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { Entregable, ReponderarEntregablesPayload } from '../types/Entregable';
import { PERIODOS_ACADEMICOS_DEMO } from '../utils/periodosAcademicosDemo';

beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
});

async function preparar() {
  const asignacionCursoId = crypto.randomUUID();
  const periodoAcademicoId = crypto.randomUUID();
  PERIODOS_ACADEMICOS_DEMO[periodoAcademicoId] = 'ACTIVO';
  const crear = (nombre: string) =>
    entregablesService.registrar({
      asignacionCursoId,
      periodoAcademicoId,
      entregablePadreId: null,
      nombre,
      descripcion: `Indicaciones de ${nombre}`,
      fechaLimite: '2026-11-10',
      peso: 77,
    });
  const primero = await crear('Investigación');
  const segundo = await crear('Exposición');
  const store = useEntregablesStore();
  await store.cargar(asignacionCursoId, periodoAcademicoId);
  const payload: ReponderarEntregablesPayload = {
    asignacionCursoId,
    periodoAcademicoId,
    ponderaciones: [
      { entregableId: primero.id, peso: 2 },
      { entregableId: segundo.id, peso: 3 },
    ],
  };
  return { store, primero, segundo, payload };
}

describe('Ponderaciones: servicio simulado y store', () => {
  it('inicia en 1, guarda el lote publicado y conserva los datos pedagógicos', async () => {
    const { store, primero, segundo, payload } = await preparar();
    expect([primero.peso, segundo.peso]).toEqual([1, 1]);
    expect(await store.reponderar(payload)).toBe(true);
    expect(store.entregables).toEqual([
      { ...primero, peso: 2 },
      { ...segundo, peso: 3 },
    ]);
    expect(store.entregables.reduce((suma, e) => suma + e.peso, 0)).toBe(5);
    await store.cargar(payload.asignacionCursoId, payload.periodoAcademicoId);
    expect(store.entregables.map((e) => e.peso)).toEqual([2, 3]);
  });

  for (const peso of [0, -1, 1.5, 101, NaN, Infinity]) {
    it(`rechaza el lote completo si un peso es inválido (${peso})`, async () => {
      const { store, primero, segundo, payload } = await preparar();
      payload.ponderaciones[1]!.peso = peso;
      expect(await store.reponderar(payload)).toBe(false);
      expect(store.entregables).toEqual([primero, segundo]);
      await expect(entregablesService.reponderar(payload)).rejects.toThrow('entre 1 y 100');
      expect(
        await entregablesService.listar(payload.asignacionCursoId, payload.periodoAcademicoId),
      ).toEqual([primero, segundo]);
    });
  }

  it('acepta los límites sin exigir una suma de 100', async () => {
    const { store, payload } = await preparar();
    payload.ponderaciones[0]!.peso = 1;
    payload.ponderaciones[1]!.peso = 100;
    expect(await store.reponderar(payload)).toBe(true);
    expect(store.entregables.map((e) => e.peso)).toEqual([1, 100]);
  });

  it('rechaza ids duplicados, ajenos y lotes incompletos sin cambios parciales', async () => {
    const { payload, primero, segundo } = await preparar();
    for (const ponderaciones of [
      [payload.ponderaciones[0]!],
      [payload.ponderaciones[0]!, payload.ponderaciones[0]!],
      [payload.ponderaciones[0]!, { entregableId: 'ajeno', peso: 4 }],
    ]) {
      await expect(entregablesService.reponderar({ ...payload, ponderaciones })).rejects.toThrow(
        'raíz',
      );
    }
    expect(
      await entregablesService.listar(payload.asignacionCursoId, payload.periodoAcademicoId),
    ).toEqual([primero, segundo]);
  });

  it('bloquea periodos cerrados y desconocidos tanto en store como en servicio', async () => {
    const { store, primero, segundo, payload } = await preparar();
    PERIODOS_ACADEMICOS_DEMO[payload.periodoAcademicoId] = 'CERRADO';
    expect(await store.reponderar(payload)).toBe(false);
    await expect(entregablesService.reponderar(payload)).rejects.toThrow('periodo activo');
    delete PERIODOS_ACADEMICOS_DEMO[payload.periodoAcademicoId];
    await expect(entregablesService.reponderar(payload)).rejects.toThrow('periodo activo');
    expect(store.entregables).toEqual([primero, segundo]);
  });

  it('aísla cursos, periodos y entregables hijos al actualizar raíces', async () => {
    const { store, primero, payload } = await preparar();
    const hijo = await entregablesService.registrar({
      ...primero,
      entregablePadreId: primero.id,
      nombre: 'Hijo existente',
    });
    const otroCurso = await entregablesService.registrar({
      ...primero,
      asignacionCursoId: 'otro-curso',
    });
    const otroPeriodo = await entregablesService.registrar({
      ...primero,
      periodoAcademicoId: 'otro-periodo',
    });
    expect(await store.reponderar(payload)).toBe(true);
    expect(store.entregables.find((e) => e.id === hijo.id)?.peso).toBe(1);
    expect(await entregablesService.listar('otro-curso', payload.periodoAcademicoId)).toEqual([
      otroCurso,
    ]);
    expect(await entregablesService.listar(payload.asignacionCursoId, 'otro-periodo')).toEqual([
      otroPeriodo,
    ]);
    await store.cargar('otro-curso', payload.periodoAcademicoId);
    expect(await store.reponderar(payload)).toBe(false);
    expect(store.entregables).toEqual([otroCurso]);
  });

  it('mantiene los originales si el guardado falla', async () => {
    const { store, primero, segundo, payload } = await preparar();
    vi.spyOn(entregablesService, 'reponderar').mockRejectedValueOnce(new Error('Fallo simulado'));
    expect(await store.reponderar(payload)).toBe(false);
    expect(store.entregables).toEqual([primero, segundo]);
    expect(store.mensajeError).toBe('Fallo simulado');
    expect(store.cargando).toBe(false);
  });

  it('ignora una carga anterior que termina después de cambiar de curso', async () => {
    let resolver!: (entregables: Entregable[]) => void;
    vi.spyOn(entregablesService, 'listar')
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolver = resolve;
          }),
      )
      .mockResolvedValueOnce([]);
    const store = useEntregablesStore();
    const pendiente = store.cargar('A', 'periodo');
    await store.cargar('B', 'periodo');
    resolver([{ id: 'A', asignacionCursoId: 'A' } as Entregable]);
    await pendiente;
    expect(store.entregables).toEqual([]);
    expect(store.cargando).toBe(false);
  });

  it('no aplica un guardado tardío al curso al que se acaba de navegar', async () => {
    const { store, payload } = await preparar();
    let resolver!: (entregables: Entregable[]) => void;
    vi.spyOn(entregablesService, 'reponderar').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );
    const pendiente = store.reponderar(payload);
    await store.cargar('otro-curso-vacio', payload.periodoAcademicoId);
    resolver([{ id: 'curso-anterior' } as Entregable]);
    await pendiente;
    expect(store.entregables).toEqual([]);
    expect(store.cargando).toBe(false);
  });
});
