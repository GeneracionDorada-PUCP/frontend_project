import { beforeEach, describe, expect, it, vi } from 'vitest';

import { http } from '@/shared/api/http';

import { usuariosService } from '../usuariosService';

vi.mock('@/shared/api/http', () => ({
  http: {
    get: vi.fn<() => Promise<unknown>>(),
    post: vi.fn<() => Promise<unknown>>(),
  },
}));

const PERSONA = '5f0c9a2e-0000-4000-8000-000000000001';

describe('usuariosService: bloqueo de cuentas (TR-H18)', () => {
  beforeEach(() => {
    vi.mocked(http.get).mockReset();
    vi.mocked(http.post).mockReset();
  });

  it('CA-58: obtenerBloqueo pide la situación de la cuenta y devuelve el cuerpo', async () => {
    const vista = { tieneCuenta: true, accion: 'BLOQUEAR', permitido: true };
    vi.mocked(http.get).mockResolvedValue({ data: vista });

    const resultado = await usuariosService.obtenerBloqueo(PERSONA);

    expect(http.get).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}/cuenta/bloqueo`);
    expect(resultado).toEqual(vista);
  });

  it('CA-39: bloquearUsuario hace POST a bloquear y devuelve el estado y los avisos', async () => {
    vi.mocked(http.post).mockResolvedValue({
      data: { estadoCuenta: 'BLOQUEADA', advertencias: ['SIN_DIRECTOR'] },
    });

    const resultado = await usuariosService.bloquearUsuario(PERSONA);

    expect(http.post).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}/cuenta/bloquear`);
    expect(resultado).toEqual({ estadoCuenta: 'BLOQUEADA', advertencias: ['SIN_DIRECTOR'] });
  });

  it('CA-46: desbloquearUsuario hace POST a desbloquear y devuelve el estado', async () => {
    vi.mocked(http.post).mockResolvedValue({ data: { estadoCuenta: 'ACTIVA' } });

    const resultado = await usuariosService.desbloquearUsuario(PERSONA);

    expect(http.post).toHaveBeenCalledWith(`/usuarios/personas/${PERSONA}/cuenta/desbloquear`);
    expect(resultado).toEqual({ estadoCuenta: 'ACTIVA' });
  });
});
