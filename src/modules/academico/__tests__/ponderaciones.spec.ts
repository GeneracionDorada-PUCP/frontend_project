import { createPinia, setActivePinia } from 'pinia';
import { flushPromises } from '@vue/test-utils';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { entregablesService } from '../services/entregablesService';
import { useEntregablesStore } from '../stores/entregablesStore';
import type { Entregable, ReponderarEntregablesPayload } from '../types/Entregable';
import type { ResumenPonderacionesApiDto } from '../types/EntregablesApi';
import { instalarApiEntregablesPrueba } from './fixtures/entregablesHttp';

let api: ReturnType<typeof instalarApiEntregablesPrueba>;
beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
  api = instalarApiEntregablesPrueba();
});

async function preparar() {
  const asignacionCursoId = 'asignacion-a';
  const periodoAcademicoId = 'periodo-abierto';
  const crear = (nombre: string) =>
    entregablesService.registrar({
      asignacionCursoId,
      periodoAcademicoId,
      entregablePadreId: null,
      nombre,
      descripcion: `Indicaciones de ${nombre}`,
      fechaLimite: null,
      peso: 1,
    });
  const primero = await crear('Investigación');
  const segundo = await crear('Exposición');
  const store = useEntregablesStore();
  await store.cargar(asignacionCursoId, periodoAcademicoId, 'ABIERTO');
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

describe('Ponderaciones: store conectado a HTTP', () => {
  it('guarda un solo lote, aplica el resumen del servidor y recupera pesos al recargar', async () => {
    const { store, primero, segundo, payload } = await preparar();
    expect(await store.reponderar(payload)).toBe(true);
    expect(api.patch).toHaveBeenCalledExactlyOnceWith('/entregable/reponderar', {
      asignacionCursoId: payload.asignacionCursoId,
      periodoAcademicoId: payload.periodoAcademicoId,
      items: [
        { id: primero.id, pesoComponente: 2 },
        { id: segundo.id, pesoComponente: 3 },
      ],
    });
    expect(store.entregables).toEqual([
      { ...primero, peso: 2 },
      { ...segundo, peso: 3 },
    ]);
    expect(store.resumen?.formulaTexto).toBe('Nota Final = (2*E1 + 3*E2) / 5');
    setActivePinia(createPinia());
    const recargado = useEntregablesStore();
    await recargado.cargar(payload.asignacionCursoId, payload.periodoAcademicoId, 'ABIERTO');
    expect(recargado.entregables.map((e) => e.peso)).toEqual([2, 3]);
  });

  for (const peso of [-1, 101, NaN, Infinity]) {
    it(`rechaza el lote completo si un peso es inválido (${peso})`, async () => {
      const { store, primero, segundo, payload } = await preparar();
      payload.ponderaciones[1]!.peso = peso;
      expect(await store.reponderar(payload)).toBe(false);
      expect(store.entregables).toEqual([primero, segundo]);
      expect(api.patch).not.toHaveBeenCalled();
    });
  }

  it('acepta cero, decimales y el límite 100 sin exigir una suma de 100', async () => {
    const { store, payload } = await preparar();
    for (const pesos of [
      [0, 1.5],
      [100, 100],
      [0, 0],
    ]) {
      payload.ponderaciones.forEach((item, i) => {
        item.peso = pesos[i]!;
      });
      expect(await store.reponderar(payload)).toBe(true);
      expect(store.entregables.map((e) => e.peso)).toEqual(pesos);
    }
  });

  it('rechaza ids duplicados, ajenos y lotes incompletos sin llamar a HTTP', async () => {
    const { store, payload, primero, segundo } = await preparar();
    for (const ponderaciones of [
      [payload.ponderaciones[0]!],
      [payload.ponderaciones[0]!, payload.ponderaciones[0]!],
      [payload.ponderaciones[0]!, { entregableId: 'ajeno', peso: 4 }],
    ]) {
      expect(await store.reponderar({ ...payload, ponderaciones })).toBe(false);
    }
    expect(store.entregables).toEqual([primero, segundo]);
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('bloquea periodos cerrados y desconocidos antes de enviar escrituras', async () => {
    const { store, payload, primero } = await preparar();
    api.post.mockClear();
    for (const estado of ['CERRADO', null] as const) {
      await store.cargar(payload.asignacionCursoId, payload.periodoAcademicoId, estado);
      expect(await store.reponderar(payload)).toBe(false);
      expect(await store.registrar(primero)).toBe(false);
    }
    expect(api.patch).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('conserva pesos y expone la restricción del backend si el PATCH falla', async () => {
    const { store, primero, segundo, payload } = await preparar();
    api.patch.mockRejectedValueOnce(
      new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        statusText: 'Forbidden',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { message: 'No tiene permisos sobre esta asignación' },
      }),
    );
    expect(await store.reponderar(payload)).toBe(false);
    expect(store.entregables).toEqual([primero, segundo]);
    expect(store.mensajeError).toBe('No tiene permisos sobre esta asignación');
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
    const pendiente = store.cargar('A', 'periodo', 'ABIERTO');
    await store.cargar('B', 'periodo', 'ABIERTO');
    resolver([{ id: 'A', asignacionCursoId: 'A' } as Entregable]);
    await pendiente;
    expect(store.entregables).toEqual([]);
    expect(store.resumen?.asignacionCursoId).toBe('B');
    expect(store.cargando).toBe(false);
  });

  it('no aplica un guardado tardío al curso al que se acaba de navegar', async () => {
    const { store, payload } = await preparar();
    let resolver!: (resumen: ResumenPonderacionesApiDto) => void;
    vi.spyOn(entregablesService, 'reponderar').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolver = resolve;
        }),
    );
    const pendiente = store.reponderar(payload);
    await flushPromises(); // Espera a que comience la escritura tras revalidar el periodo.
    await store.cargar('otro-curso-vacio', payload.periodoAcademicoId, 'ABIERTO');
    resolver(api.resumen(payload.asignacionCursoId, payload.periodoAcademicoId));
    await pendiente;
    expect(store.entregables).toEqual([]);
    expect(store.resumen?.asignacionCursoId).toBe('otro-curso-vacio');
    expect(store.cargando).toBe(false);
  });

  it('no ofrece repetir un POST exitoso cuando falla después la consulta del resumen', async () => {
    const { store, primero } = await preparar();
    vi.spyOn(entregablesService, 'obtenerResumen').mockRejectedValueOnce(
      new Error('Resumen no disponible'),
    );
    expect(await store.registrar({ ...primero, nombre: 'Nuevo' })).toBe(true);
    expect(store.entregables).toHaveLength(3);
    expect(store.mensajeError).toBeNull();
    expect(store.errorResumen).toBe('Resumen no disponible');
    expect(store.resumen).toBeNull();
  });
});
