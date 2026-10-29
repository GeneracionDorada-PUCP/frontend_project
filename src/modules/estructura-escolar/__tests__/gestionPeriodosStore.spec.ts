import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useGestionPeriodosStore } from '../stores/gestionPeriodosStore';

vi.mock('../services/estructuraEscolarService', () => ({ estructuraEscolarService: { listarAniosEscolares: vi.fn(), listarPeriodos: vi.fn() } }));

describe('gestionPeriodosStore en modo simulación', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('carga fixtures, cambia de año y no persiste fuera de memoria', async () => {
    const store = useGestionPeriodosStore();
    await store.inicializar('simulacion');
    expect(store.anios.map((item) => item.anio)).toEqual([2027, 2026]);
    expect(store.periodosDelAnio).toHaveLength(4);
    store.simularAnio('ACTIVO');
    expect(store.anioSeleccionado?.activo).toBe('ACTIVO');
    await store.seleccionarAnio('demo-2026');
    expect(store.periodosDelAnio.every((item) => item.anioEscolarId === 'demo-2026')).toBe(true);
  });

  it('rechaza abrir un segundo período y valida solapamientos', async () => {
    const store = useGestionPeriodosStore();
    await store.inicializar('simulacion');
    const segundo = store.periodosDelAnio[1]!;
    store.simularPeriodo(segundo.id, 'ABIERTO');
    expect(segundo.estado).toBe('CERRADO');
    expect(store.editarFechasSimuladas(segundo.id, '2027-03-15', '2027-05-15')).toContain('solapan');
  });
});
