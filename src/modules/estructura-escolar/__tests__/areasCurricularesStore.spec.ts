import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { areaCurricularService } from '@/modules/estructura-escolar/services/areaCurricularService';
import { useAreasCurricularesStore } from '@/modules/estructura-escolar/stores/areasCurricularesStore';
import type { AreaCurricular, Competencia } from '@/modules/estructura-escolar/types/AreaCurricular';

vi.mock('@/modules/estructura-escolar/services/areaCurricularService');
vi.mock('@/modules/estructura-escolar/services/competenciasService', () => ({
  competenciasService: {
    listar: vi.fn<() => Promise<Competencia[]>>().mockResolvedValue([]),
    crear: vi.fn<() => Promise<Competencia>>(),
    actualizar: vi.fn<() => Promise<Competencia>>(),
    eliminar: vi.fn<() => Promise<Competencia>>(),
  },
}));

const mockAreas: AreaCurricular[] = [
  { id: 'uuid-1', nombre: 'Matemática', descripcion: 'Lógica matemática', vigencia: true, competencias: [] },
  { id: 'uuid-2', nombre: 'Comunicación', descripcion: 'Expresión oral y escrita', vigencia: true, competencias: [] },
];

describe('useAreasCurricularesStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('cargar obtiene la lista de áreas curriculares y actualiza el estado', async () => {
    vi.mocked(areaCurricularService.listar).mockResolvedValue(mockAreas);
    const store = useAreasCurricularesStore();

    await store.cargar();

    expect(store.areas).toEqual(mockAreas);
    expect(store.cargando).toBe(false);
  });

  it('crear registra una nueva área curricular y recarga la lista', async () => {
    vi.mocked(areaCurricularService.crear).mockResolvedValue({
      id: 'uuid-3',
      nombre: 'Inglés',
      vigencia: true,
    });
    vi.mocked(areaCurricularService.listar).mockResolvedValue([
      ...mockAreas,
      { id: 'uuid-3', nombre: 'Inglés', vigencia: true },
    ]);
    const store = useAreasCurricularesStore();

    const nueva = await store.crear({ nombre: 'Inglés', vigencia: true });

    expect(nueva.nombre).toBe('Inglés');
    expect(store.areas).toHaveLength(3);
    expect(store.guardando).toBe(false);
  });

  it('actualizar modifica los datos y recarga la lista', async () => {
    const actualizada: AreaCurricular = {
      id: 'uuid-1',
      nombre: 'Matemática Avanzada',
      vigencia: true,
    };
    vi.mocked(areaCurricularService.actualizar).mockResolvedValue(actualizada);
    vi.mocked(areaCurricularService.listar).mockResolvedValue([actualizada, mockAreas[1]!]);
    const store = useAreasCurricularesStore();

    const resultado = await store.actualizar('uuid-1', { nombre: 'Matemática Avanzada' });

    expect(resultado.nombre).toBe('Matemática Avanzada');
    expect(store.areas[0]?.nombre).toBe('Matemática Avanzada');
    expect(store.guardando).toBe(false);
  });

  it('eliminar ejecuta borrado lógico actualizando vigencia a false y recarga la lista', async () => {
    vi.mocked(areaCurricularService.eliminar).mockResolvedValue({
      id: 'uuid-1',
      nombre: 'Matemática',
      vigencia: false,
    });
    vi.mocked(areaCurricularService.listar).mockResolvedValue([
      { ...mockAreas[0]!, vigencia: false },
      mockAreas[1]!,
    ]);
    const store = useAreasCurricularesStore();

    await store.eliminar('uuid-1');

    expect(areaCurricularService.eliminar).toHaveBeenCalledWith('uuid-1');
    expect(store.guardando).toBe(false);
  });
});
