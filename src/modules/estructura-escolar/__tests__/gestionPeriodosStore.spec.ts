import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useGestionPeriodosStore } from '../stores/gestionPeriodosStore';

vi.mock('../services/estructuraEscolarService', () => ({ estructuraEscolarService: { listarAniosEscolares: vi.fn(), listarPeriodos: vi.fn() } }));

describe('gestionPeriodosStore en modo simulacion', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('carga fixtures, cambia de anio y no persiste fuera de memoria', async () => {
    const store = useGestionPeriodosStore();
    await store.inicializar('simulacion');
    expect(store.anios.map((item) => item.anio)).toEqual([2027, 2026]);
    expect(store.periodosDelAnio).toHaveLength(4);
    store.simularAnio('ACTIVO');
    expect(store.anioSeleccionado?.activo).toBe('ACTIVO');
    await store.seleccionarAnio('demo-2026');
    expect(store.periodosDelAnio.every((item) => item.anioEscolarId === 'demo-2026')).toBe(true);
  });

  it('rechaza abrir un segundo periodo y valida solapamientos', async () => {
    const store = useGestionPeriodosStore();
    await store.inicializar('simulacion');
    await store.seleccionarAnio('demo-2027');
    store.simularAnio('ACTIVO');
    store.simularPeriodo(store.periodosDelAnio[0]!.id, 'ABIERTO');
    const segundo = store.periodosDelAnio[1]!;
    expect(() => store.simularPeriodo(segundo.id, 'ABIERTO')).toThrow('Solo puede existir');
    expect(store.editarFechasSimuladas(segundo.id, '2027-03-15', '2027-05-15')).toContain('solapan');
  });

  it('cierra solo el periodo seleccionado y conserva los futuros POR_ABRIR', async () => {
    const store = useGestionPeriodosStore();
    await store.inicializar('simulacion', 'flujo-2026');
    await store.seleccionarAnio('demo-2026');
    expect(store.periodosDelAnio.map((item) => item.estado)).toEqual(['ABIERTO', 'POR_ABRIR', 'POR_ABRIR', 'POR_ABRIR']);
    const estadosIniciales = new Map(store.periodosDelAnio.map((item) => [item.id, item.estado]));

    store.simularPeriodo('flujo-2026-p1', 'CERRADO');
    expect(store.periodosDelAnio.find((item) => item.id === 'flujo-2026-p1')?.estado).toBe('CERRADO');
    expect(store.periodosDelAnio.filter((item) => item.id !== 'flujo-2026-p1').map((item) => item.estado)).toEqual(['POR_ABRIR', 'POR_ABRIR', 'POR_ABRIR']);
    store.simularPeriodo('flujo-2026-p2', 'ABIERTO');
    store.simularPeriodo('flujo-2026-p2', 'CERRADO');
    expect(store.periodosDelAnio.find((item) => item.id === 'flujo-2026-p3')?.estado).toBe(estadosIniciales.get('flujo-2026-p3'));
    expect(store.periodosDelAnio.find((item) => item.id === 'flujo-2026-p4')?.estado).toBe(estadosIniciales.get('flujo-2026-p4'));
    expect(() => store.simularPeriodo('flujo-2026-p3', 'CERRADO')).toThrow('Transici');
  });

  it('impide dos periodos abiertos, aisla los anios y reinicia el escenario', async () => {
    const store = useGestionPeriodosStore();
    await store.inicializar('simulacion', 'flujo-2026');
    await store.seleccionarAnio('demo-2026');
    store.simularPeriodo('flujo-2026-p1', 'CERRADO');
    store.simularPeriodo('flujo-2026-p2', 'ABIERTO');
    expect(() => store.simularPeriodo('flujo-2026-p3', 'ABIERTO')).toThrow('Solo puede existir');
    await store.seleccionarAnio('demo-2027');
    expect(store.periodosDelAnio.every((item) => item.id.startsWith('demo-2027-'))).toBe(true);
    expect(store.periodosDelAnio.every((item) => item.estado === 'POR_ABRIR')).toBe(true);
    await store.seleccionarAnio('demo-2026');
    expect(store.periodosDelAnio.find((item) => item.id === 'flujo-2026-p2')?.estado).toBe('ABIERTO');
    await store.reiniciarSimulacion();
    expect(store.periodosDelAnio.map((item) => item.estado)).toEqual(['ABIERTO', 'POR_ABRIR', 'POR_ABRIR', 'POR_ABRIR']);
  });
});
