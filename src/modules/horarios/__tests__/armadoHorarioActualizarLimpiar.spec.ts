import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { estructuraEscolarService } from '@/modules/estructura-escolar/services/estructuraEscolarService';
import { armadoHorariosService } from '@/modules/horarios/services/armadoHorariosService';
import { useArmadoHorarioStore } from '@/modules/horarios/stores/armadoHorarioStore';
import type { SeccionConEstadoHorario } from '@/modules/horarios/types/Horario';

vi.mock('@/modules/estructura-escolar/services/estructuraEscolarService');
vi.mock('@/modules/horarios/services/armadoHorariosService');

function fila(
  id: string,
  estadoHorario: SeccionConEstadoHorario['estadoHorario'],
  anioId = 'a1',
): SeccionConEstadoHorario {
  return {
    seccion: {
      id,
      nombre: id.toUpperCase(),
      gradoId: 'g1',
      gradoNombre: '1.°',
      anioEscolarId: anioId,
      estadoAnio: 'ACTIVO',
      aforo: 30,
    },
    estadoHorario,
  };
}

const ANIOS = [
  { id: 'a0', anio: 2025, activo: 'CERRADO' as const },
  { id: 'a1', anio: 2026, activo: 'ACTIVO' as const },
];

beforeEach(() => {
  setActivePinia(createPinia());
  vi.resetAllMocks();
  vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue(ANIOS);
  vi.mocked(estructuraEscolarService.listarGradosVigentes).mockResolvedValue([
    { id: 'g1', nombre: '1.°', vigente: true },
  ]);
  vi.mocked(armadoHorariosService.listarSecciones).mockImplementation(async (anioId) =>
    anioId === 'a1' ? [fila('s1', null), fila('s2', 'BORRADOR')] : [fila('s0', 'PUBLICADO', 'a0')],
  );
});

describe('armadoHorarioStore: actualizar', () => {
  it('vuelve a pedir años, grados y solo las secciones del año elegido, y lo conserva', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();
    await store.seleccionarAnio('a0');
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockClear();
    vi.mocked(estructuraEscolarService.listarGradosVigentes).mockClear();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await store.actualizar();

    expect(estructuraEscolarService.listarAniosEscolares).toHaveBeenCalledTimes(1);
    expect(estructuraEscolarService.listarGradosVigentes).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledTimes(1);
    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a0');
    expect(store.anioSeleccionadoId).toBe('a0');
    expect(store.resultados.map((r) => r.seccion.id)).toEqual(['s0']);
  });

  it('los otros años que había en memoria se vuelven a pedir cuando se eligen', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();
    await store.seleccionarAnio('a0');
    await store.actualizar();
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await store.seleccionarAnio('a1');

    expect(armadoHorariosService.listarSecciones).toHaveBeenCalledWith('a1');
  });

  it('enciende «actualizando» mientras espera, salvo en segundo plano', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();
    let terminar: (lista: SeccionConEstadoHorario[]) => void = () => undefined;
    vi.mocked(armadoHorariosService.listarSecciones).mockReturnValue(
      new Promise((resolver) => {
        terminar = resolver;
      }),
    );

    const manual = store.actualizar();
    expect(store.actualizando).toBe(true);
    await vi.waitFor(() => expect(armadoHorariosService.listarSecciones).toHaveBeenCalled());
    terminar([]);
    await manual;
    expect(store.actualizando).toBe(false);

    const silenciosa = store.actualizar({ silencioso: true });
    expect(store.actualizando).toBe(false);
    await vi.waitFor(() => expect(armadoHorariosService.listarSecciones).toHaveBeenCalled());
    terminar([]);
    await silenciosa;
  });

  it('si el año elegido ya no existe vuelve al año activo', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();
    await store.seleccionarAnio('a0');
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockResolvedValue([ANIOS[1]!]);

    await store.actualizar();

    expect(store.anioSeleccionadoId).toBe('a1');
  });

  it('si falla, se propaga el error, conserva lo que se ve y apaga «actualizando»', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();
    vi.mocked(estructuraEscolarService.listarAniosEscolares).mockRejectedValue(new Error('sin red'));

    await expect(store.actualizar()).rejects.toThrow('sin red');

    expect(store.resultados).toHaveLength(2);
    expect(store.actualizando).toBe(false);
  });
});

describe('armadoHorarioStore: limpiar filtros', () => {
  it('sin cambios respecto de la apertura no hay filtros que limpiar', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();

    expect(store.hayFiltros).toBe(false);

    store.seleccionarEstado('BORRADOR');
    expect(store.hayFiltros).toBe(true);
  });

  it('un año distinto del activo también cuenta como filtro', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();

    await store.seleccionarAnio('a0');

    expect(store.hayFiltros).toBe(true);
  });

  it('restablece año activo, grado, sección y estado, sin pedir nada al servidor', async () => {
    const store = useArmadoHorarioStore();
    await store.inicializar();
    await store.seleccionarAnio('a0');
    store.seleccionarGrado('g1');
    store.seleccionarSeccion('S0');
    store.seleccionarEstado('SIN_HORARIO');
    vi.mocked(armadoHorariosService.listarSecciones).mockClear();

    await store.limpiarFiltros();

    expect(armadoHorariosService.listarSecciones).not.toHaveBeenCalled();
    expect(store.anioSeleccionadoId).toBe('a1');
    expect(store.gradoFiltroId).toBeNull();
    expect(store.seccionFiltroNombre).toBeNull();
    expect(store.estadoFiltro).toBe('todos');
    expect(store.resultados).toHaveLength(2);
    expect(store.hayFiltros).toBe(false);
  });
});
