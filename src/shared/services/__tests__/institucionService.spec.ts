import { beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/shared/api/http';

import { obtenerNombreInstitucion } from '../institucionService';

vi.mock('@/shared/api/http', () => ({
  http: { get: vi.fn<() => Promise<unknown>>() },
}));

describe('obtenerNombreInstitucion', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
  });

  it('pide el nombre al endpoint público, sin sesión, y lo devuelve', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: { nombre: 'Colegio San Martín' } });

    const nombre = await obtenerNombreInstitucion();

    expect(http.get).toHaveBeenCalledWith('/publico/institucion');
    expect(nombre).toBe('Colegio San Martín');
  });
});
