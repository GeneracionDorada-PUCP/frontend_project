import { beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/shared/api/http';

import type { PayloadRegistrarEstudiante } from '../../types/usuarios';
import { usuariosService } from '../usuariosService';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
  },
}));

describe('usuariosService: vínculos de estudiantes y apoderados (TR-H09)', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.post).mockReset();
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
});
