import { beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/shared/api/http';

import { obtenerMiHorario } from '../miHorarioService';

vi.mock('@/shared/api/http', () => ({
  http: { get: vi.fn<() => Promise<unknown>>() },
}));

describe('obtenerMiHorario', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.get).mockResolvedValue({ data: { anioEscolarId: 'a26' } });
  });

  it('pide la semana del docente sin indicar año, para que el servidor elija el activo', async () => {
    const vista = await obtenerMiHorario();

    expect(http.get).toHaveBeenCalledWith('/horarios/mi-horario', {
      params: { anioEscolarId: undefined },
    });
    expect(vista).toEqual({ anioEscolarId: 'a26' });
  });

  it('con un año lo manda como parámetro', async () => {
    await obtenerMiHorario('a25');

    expect(http.get).toHaveBeenCalledWith('/horarios/mi-horario', {
      params: { anioEscolarId: 'a25' },
    });
  });
});
