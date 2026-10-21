import { beforeEach, describe, expect, it, vi } from 'vitest';

import { configuracionHorarioService } from '@/modules/horarios/services/configuracionHorarioService';
import type { GuardarConfiguracionHorario } from '@/modules/horarios/types/ConfiguracionHorario';
import { http } from '@/shared/api/http';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    put: vi.fn<() => Promise<unknown>>(),
  },
}));

const ANIO_ID = '9d2c4f10-3b7a-4e58-a1c6-0f8e7d6b5a49';

const datos: GuardarConfiguracionHorario = {
  horaInicio: '08:00',
  duracionHoraMin: 45,
  cantidadHoras: 8,
  recesos: [{ despuesDeHora: 4, duracionMin: 30 }],
};

describe('configuracionHorarioService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consultar pide la jornada del año y devuelve el cuerpo de la respuesta', async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: { anio: 2027 } });

    const jornada = await configuracionHorarioService.consultar(ANIO_ID);

    expect(http.get).toHaveBeenCalledWith(`/horarios/configuracion/${ANIO_ID}`);
    expect(jornada).toEqual({ anio: 2027 });
  });

  it('guardar envía los parámetros con PUT y devuelve la jornada guardada', async () => {
    vi.mocked(http.put).mockResolvedValueOnce({ data: { anio: 2027, cantidadHoras: 8 } });

    const jornada = await configuracionHorarioService.guardar(ANIO_ID, datos);

    expect(http.put).toHaveBeenCalledWith(`/horarios/configuracion/${ANIO_ID}`, datos);
    expect(jornada).toEqual({ anio: 2027, cantidadHoras: 8 });
  });

  it('deja pasar el error de la API sin modificarlo', async () => {
    const error = new Error('fallo');
    vi.mocked(http.get).mockRejectedValueOnce(error);

    await expect(configuracionHorarioService.consultar(ANIO_ID)).rejects.toBe(error);
  });
});
