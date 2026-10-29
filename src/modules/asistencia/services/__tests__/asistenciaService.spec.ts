import { beforeEach, describe, expect, it, vi } from 'vitest';

import { asistenciaService } from '@/modules/asistencia/services/asistenciaService';
import type { CambioEntrada, RegistroEntrada } from '@/modules/asistencia/types/Asistencia';
import { http } from '@/shared/api/http';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
    patch: vi.fn<() => Promise<unknown>>(),
  },
}));

const MATRICULA_ID = '3f6c1a52-8d4e-4b79-9a20-5e1c7d8b4f36';

describe('asistenciaService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('consultar sin fecha pide el día de hoy sin parámetros y devuelve el cuerpo', async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: { tipoDia: 'HOY' } });

    const dia = await asistenciaService.consultar();

    expect(http.get).toHaveBeenCalledWith('/asistencia/mi-seccion', undefined);
    expect(dia).toEqual({ tipoDia: 'HOY' });
  });

  it('consultar con fecha la envía como parámetro de consulta', async () => {
    vi.mocked(http.get).mockResolvedValueOnce({ data: { tipoDia: 'PASADO' } });

    const dia = await asistenciaService.consultar('2026-10-23');

    expect(http.get).toHaveBeenCalledWith('/asistencia/mi-seccion', {
      params: { fecha: '2026-10-23' },
    });
    expect(dia).toEqual({ tipoDia: 'PASADO' });
  });

  it('registrarHoy envía los registros con POST y devuelve el día guardado', async () => {
    const registros: RegistroEntrada[] = [
      { matriculaId: MATRICULA_ID, estado: 'TARDANZA', observacion: 'Llegó a las 8:15' },
    ];
    vi.mocked(http.post).mockResolvedValueOnce({ data: { registroExiste: true } });

    const dia = await asistenciaService.registrarHoy(registros);

    expect(http.post).toHaveBeenCalledWith('/asistencia/mi-seccion/hoy', { registros });
    expect(dia).toEqual({ registroExiste: true });
  });

  it('corregirHoy envía los cambios con PATCH y devuelve el día corregido', async () => {
    const cambios: CambioEntrada[] = [{ matriculaId: MATRICULA_ID, estado: 'AUSENTE' }];
    vi.mocked(http.patch).mockResolvedValueOnce({ data: { editable: true } });

    const dia = await asistenciaService.corregirHoy(cambios);

    expect(http.patch).toHaveBeenCalledWith('/asistencia/mi-seccion/hoy', { cambios });
    expect(dia).toEqual({ editable: true });
  });
});
