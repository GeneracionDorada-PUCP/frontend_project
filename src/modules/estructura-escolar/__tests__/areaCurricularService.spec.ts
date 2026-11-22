import { beforeEach, describe, expect, it, vi } from 'vitest';

import { areaCurricularService } from '@/modules/estructura-escolar/services/areaCurricularService';
import type {
  AreaCurricular,
  CreateAreaCurricularDto,
  UpdateAreaCurricularDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';
import { http } from '@/shared/api/http';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<any>>(),
    post: vi.fn<() => Promise<any>>(),
    patch: vi.fn<() => Promise<any>>(),
    delete: vi.fn<() => Promise<any>>(),
  },
}));

describe('areaCurricularService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listar envía petición GET con parámetros de búsqueda y vigencia', async () => {
    const mockAreas: AreaCurricular[] = [
      { id: 'uuid-1', nombre: 'Matemática', vigencia: true },
      { id: 'uuid-2', nombre: 'Comunicación', vigencia: false },
    ];
    vi.mocked(http.get).mockResolvedValue({ data: mockAreas });

    const resultado = await areaCurricularService.listar({ buscar: 'mat', vigencia: true });

    expect(http.get).toHaveBeenCalledWith('/area-curricular', {
      params: { buscar: 'mat', vigencia: true },
    });
    expect(resultado).toEqual(mockAreas);
  });

  it('listar sin filtros envía petición GET sin parámetros vacíos', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [] });

    await areaCurricularService.listar();

    expect(http.get).toHaveBeenCalledWith('/area-curricular', {
      params: {},
    });
  });

  it('obtenerPorId realiza petición GET al endpoint con el ID', async () => {
    const mockArea: AreaCurricular = { id: 'uuid-1', nombre: 'Arte y Cultura', vigencia: true };
    vi.mocked(http.get).mockResolvedValue({ data: mockArea });

    const resultado = await areaCurricularService.obtenerPorId('uuid-1');

    expect(http.get).toHaveBeenCalledWith('/area-curricular/uuid-1');
    expect(resultado).toEqual(mockArea);
  });

  it('crear envía petición POST con los datos del área curricular', async () => {
    const dto: CreateAreaCurricularDto = {
      nombre: 'Ciencia y Tecnología',
      descripcion: 'Enfoque de indagación y alfabetización científica',
      vigencia: true,
    };
    const mockCreada: AreaCurricular = {
      id: 'uuid-nuevo',
      nombre: dto.nombre,
      descripcion: dto.descripcion,
      vigencia: dto.vigencia ?? true,
    };
    vi.mocked(http.post).mockResolvedValue({ data: mockCreada });

    const resultado = await areaCurricularService.crear(dto);

    expect(http.post).toHaveBeenCalledWith('/area-curricular', dto);
    expect(resultado).toEqual(mockCreada);
  });

  it('actualizar envía petición PATCH al endpoint con ID y datos parciales', async () => {
    const dto: UpdateAreaCurricularDto = {
      nombre: 'Ciencias Sociales',
      vigencia: false,
    };
    const mockActualizada: AreaCurricular = {
      id: 'uuid-1',
      nombre: 'Ciencias Sociales',
      vigencia: false,
    };
    vi.mocked(http.patch).mockResolvedValue({ data: mockActualizada });

    const resultado = await areaCurricularService.actualizar('uuid-1', dto);

    expect(http.patch).toHaveBeenCalledWith('/area-curricular/uuid-1', dto);
    expect(resultado).toEqual(mockActualizada);
  });

  it('eliminar envía petición PATCH con vigencia en false para borrado lógico', async () => {
    const mockInactivada: AreaCurricular = {
      id: 'uuid-1',
      nombre: 'Educación Física',
      vigencia: false,
    };
    vi.mocked(http.patch).mockResolvedValue({ data: mockInactivada });

    const resultado = await areaCurricularService.eliminar('uuid-1');

    expect(http.patch).toHaveBeenCalledWith('/area-curricular/uuid-1', {
      vigencia: false,
    });
    expect(resultado).toEqual(mockInactivada);
  });
});
