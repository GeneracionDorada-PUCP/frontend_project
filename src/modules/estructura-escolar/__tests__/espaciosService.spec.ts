import { beforeEach, describe, expect, it, vi } from 'vitest';

import { espaciosService } from '@/modules/estructura-escolar/services/espaciosService';
import type { DatosEspacio, Espacio } from '@/modules/estructura-escolar/types/Espacio';
import { http } from '@/shared/api/http';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
    patch: vi.fn<() => Promise<unknown>>(),
  },
}));

const ESPACIO: Espacio = {
  id: 'e1',
  nombre: 'Sala de música',
  tipo: 'SALA_DE_MUSICA',
  descripcion: null,
  capacidad: 25,
  activo: true,
};
const DATOS: DatosEspacio = {
  nombre: 'Sala de música',
  tipo: 'SALA_DE_MUSICA',
  descripcion: null,
  capacidad: 25,
};

describe('espaciosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listar pide todos los espacios y devuelve el cuerpo', async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: [ESPACIO] });

    expect(await espaciosService.listar()).toEqual([ESPACIO]);
    expect(http.get).toHaveBeenCalledWith('/espacios');
  });

  it('crear envía los datos con POST', async () => {
    vi.mocked(http.post).mockResolvedValueOnce({ data: ESPACIO });

    expect(await espaciosService.crear(DATOS)).toEqual(ESPACIO);
    expect(http.post).toHaveBeenCalledWith('/espacios', DATOS);
  });

  it('modificar envía los datos con PATCH al espacio', async () => {
    vi.mocked(http.patch).mockResolvedValueOnce({ data: ESPACIO });

    expect(await espaciosService.modificar('e1', DATOS)).toEqual(ESPACIO);
    expect(http.patch).toHaveBeenCalledWith('/espacios/e1', DATOS);
  });

  it('desactivar y reactivar usan sus rutas con PATCH y sin cuerpo', async () => {
    vi.mocked(http.patch).mockResolvedValue({ data: ESPACIO });

    await espaciosService.desactivar('e1');
    await espaciosService.reactivar('e1');

    expect(http.patch).toHaveBeenNthCalledWith(1, '/espacios/e1/desactivar');
    expect(http.patch).toHaveBeenNthCalledWith(2, '/espacios/e1/reactivar');
  });
});
