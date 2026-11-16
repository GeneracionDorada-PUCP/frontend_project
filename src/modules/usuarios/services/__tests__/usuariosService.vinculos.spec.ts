import { beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/shared/api/http';

import type { PayloadRegistrarEstudiante } from '../../types/usuarios';
import { usuariosService } from '../usuariosService';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
    put: vi.fn<() => Promise<unknown>>(),
  },
}));

describe('usuariosService: vínculos de estudiantes y apoderados (TR-H09)', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.post).mockReset();
    vi.mocked(http.put).mockReset();
  });

  it('CA-32: buscarApoderados pide GET /usuarios/apoderados/buscar con q y devuelve la lista', async () => {
    const encontrados = [
      {
        apoderadoId: 'a1',
        nombreCompleto: 'Marta Quispe Rojas',
        dni: '40123456',
        cantidadEstudiantes: 2,
      },
    ];
    vi.mocked(http.get).mockResolvedValue({ data: encontrados });

    const resultado = await usuariosService.buscarApoderados('marta');

    expect(http.get).toHaveBeenCalledWith('/usuarios/apoderados/buscar', {
      params: { q: 'marta' },
    });
    expect(resultado).toEqual(encontrados);
  });

  it('CA-32: buscarEstudiantes pide GET /usuarios/estudiantes/buscar con q', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [] });

    const resultado = await usuariosService.buscarEstudiantes('7123');

    expect(http.get).toHaveBeenCalledWith('/usuarios/estudiantes/buscar', {
      params: { q: '7123' },
    });
    expect(resultado).toEqual([]);
  });

  it('CA-25: registrarEstudiante envía el cuerpo por POST /usuarios/estudiantes y devuelve lo creado', async () => {
    const payload: PayloadRegistrarEstudiante = {
      estudiante: {
        nombres: 'Luis',
        apellidoPaterno: 'Pérez',
        dni: '71234567',
        fechaNacimiento: '2012-03-01',
        genero: 'Masculino',
      },
      apoderados: [{ apoderadoId: 'a1', parentesco: 'MADRE', esPrincipal: true }],
    };
    const creado = {
      estudianteId: 'e1',
      personaId: 'p1',
      apoderadosNuevos: [],
      cuentasPendientes: [],
    };
    vi.mocked(http.post).mockResolvedValue({ data: creado });

    const resultado = await usuariosService.registrarEstudiante(payload);

    expect(http.post).toHaveBeenCalledWith('/usuarios/estudiantes', payload);
    expect(resultado).toEqual(creado);
  });

  it('V1: obtenerApoderadosDeEstudiante pide GET /usuarios/estudiantes/:id/apoderados', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [{ apoderadoId: 'a1' }] });

    const lista = await usuariosService.obtenerApoderadosDeEstudiante('est-1');

    expect(http.get).toHaveBeenCalledWith('/usuarios/estudiantes/est-1/apoderados');
    expect(lista).toEqual([{ apoderadoId: 'a1' }]);
  });

  it('V1: reemplazarApoderadosDeEstudiante envía el conjunto por PUT y devuelve lo creado', async () => {
    const apoderados = [{ apoderadoId: 'a1', parentesco: 'MADRE' as const, esPrincipal: true }];
    vi.mocked(http.put).mockResolvedValue({
      data: { apoderadosNuevos: [], cuentasPendientes: [] },
    });

    const resultado = await usuariosService.reemplazarApoderadosDeEstudiante('est-1', apoderados);

    expect(http.put).toHaveBeenCalledWith('/usuarios/estudiantes/est-1/apoderados', { apoderados });
    expect(resultado.cuentasPendientes).toEqual([]);
  });

  it('V2: obtenerEstudiantesDeApoderado pide GET /usuarios/apoderados/:id/estudiantes', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [{ estudianteId: 'e1' }] });

    const lista = await usuariosService.obtenerEstudiantesDeApoderado('apo-1');

    expect(http.get).toHaveBeenCalledWith('/usuarios/apoderados/apo-1/estudiantes');
    expect(lista).toEqual([{ estudianteId: 'e1' }]);
  });

  it('V2: reemplazarEstudiantesDeApoderado envía el conjunto por PUT y devuelve lo que cambió', async () => {
    const estudiantes = [{ estudianteId: 'e1', parentesco: 'PADRE' as const, esPrincipal: false }];
    vi.mocked(http.put).mockResolvedValue({
      data: { estudiantesCreados: 0, estudiantesVinculados: 0, estudiantesQuitados: 1 },
    });

    const resultado = await usuariosService.reemplazarEstudiantesDeApoderado('apo-1', estudiantes);

    expect(http.put).toHaveBeenCalledWith('/usuarios/apoderados/apo-1/estudiantes', {
      estudiantes,
    });
    expect(resultado.estudiantesQuitados).toBe(1);
  });
});
