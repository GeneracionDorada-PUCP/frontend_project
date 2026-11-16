import { beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/shared/api/http';

import type { PayloadRegistrarPersona } from '../../types/usuarios';
import { usuariosService } from '../usuariosService';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    put: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
    patch: vi.fn<() => Promise<unknown>>(),
  },
}));

const PERSONA = '5f0c9a2e-0000-4000-8000-000000000001';

describe('usuariosService: gestión de roles (TR-H09)', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.put).mockReset();
    vi.mocked(http.post).mockReset();
    vi.mocked(http.patch).mockReset();
  });

  it('CA-15: obtenerRolesPersona pide los roles de la persona y devuelve el cuerpo', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: { personaId: PERSONA, roles: ['Docente'] } });

    const vista = await usuariosService.obtenerRolesPersona(PERSONA);

    expect(http.get).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}/roles`);
    expect(vista).toEqual({ personaId: PERSONA, roles: ['Docente'] });
  });

  it('CA-01: fijarRolesPersona envía los roles en el cuerpo del PUT y devuelve el resultado', async () => {
    vi.mocked(http.put).mockResolvedValue({
      data: { roles: ['Docente', 'Director'], advertencias: ['VARIOS_DIRECTORES'] },
    });

    const resultado = await usuariosService.fijarRolesPersona(PERSONA, ['Docente', 'Director']);

    expect(http.put).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}/roles`, {
      roles: ['Docente', 'Director'],
    });
    expect(resultado.advertencias).toEqual(['VARIOS_DIRECTORES']);
  });

  it('CA-17: fijarRolesPersona envía también los cursos elegidos para el perfil de docente', async () => {
    vi.mocked(http.put).mockResolvedValue({
      data: {
        roles: ['Docente'],
        advertencias: [],
        perfilesActivados: ['Docente'],
        perfilesDadosDeBaja: [],
      },
    });

    const resultado = await usuariosService.fijarRolesPersona(PERSONA, ['Docente'], ['c1', 'c2']);

    expect(http.put).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}/roles`, {
      roles: ['Docente'],
      cursosIds: ['c1', 'c2'],
    });
    expect(resultado.perfilesActivados).toEqual(['Docente']);
    expect(resultado.perfilesDadosDeBaja).toEqual([]);
  });

  it('CA-12: listarAdministrativos manda busqueda y rol como parámetros', async () => {
    vi.mocked(http.get).mockResolvedValue({
      data: { items: [], resumen: { directores: 1, administradores: 2 } },
    });

    const lista = await usuariosService.listarAdministrativos({
      busqueda: 'quispe',
      rol: 'Administrador',
    });

    expect(http.get).toHaveBeenCalledWith('/usuarios/administrativos', {
      params: { busqueda: 'quispe', rol: 'Administrador' },
    });
    expect(lista.resumen).toEqual({ directores: 1, administradores: 2 });
  });

  it('CA-12: listarAdministrativos sin filtro pide la lista completa', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: { items: [], resumen: {} } });

    await usuariosService.listarAdministrativos();

    expect(http.get).toHaveBeenCalledWith('/usuarios/administrativos', { params: undefined });
  });

  it('CA-17: registrarPersona envía los datos y los cursos por POST a /usuarios/personas y devuelve el resultado', async () => {
    const payload: PayloadRegistrarPersona = {
      nombres: 'Ana María',
      apellidoPaterno: 'Quispe',
      dni: '12345678',
      fechaNacimiento: '1985-05-12',
      genero: 'Femenino',
      correoAcceso: 'ana@colegio.edu.pe',
      roles: ['Docente', 'Director'],
      cursosIds: ['c1'],
    };
    vi.mocked(http.post).mockResolvedValue({
      data: {
        personaId: PERSONA,
        cuentaId: 'c1',
        correoAcceso: 'ana@colegio.edu.pe',
        advertencias: ['SIN_DIRECTOR'],
        perfilesActivados: ['Docente'],
      },
    });

    const resultado = await usuariosService.registrarPersona(payload);

    expect(http.post).toHaveBeenCalledWith('/usuarios/personas', payload);
    expect(resultado.advertencias).toEqual(['SIN_DIRECTOR']);
    expect(resultado.perfilesActivados).toEqual(['Docente']);
  });

  it('CA-23: actualizarPersona envía los cambios por PATCH y devuelve la ficha actualizada', async () => {
    const ficha = { personaId: PERSONA, nombres: 'Ana', telefono: null };
    vi.mocked(http.patch).mockResolvedValue({ data: ficha });

    const resultado = await usuariosService.actualizarPersona(PERSONA, {
      nombres: 'Ana',
      telefono: null,
    });

    expect(http.patch).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}`, {
      nombres: 'Ana',
      telefono: null,
    });
    expect(resultado).toEqual(ficha);
  });
});
