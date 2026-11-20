import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import type { VistaBloqueo } from '../../types/usuarios';
import { useBloqueoUsuario } from '../useBloqueoUsuario';

const confirmar = vi.hoisted(() => vi.fn<(opciones: unknown) => Promise<boolean>>());
const toast = vi.hoisted(() => ({
  exito: vi.fn<(m: string) => void>(),
  error: vi.fn<(m: string) => void>(),
}));

vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmar }));
vi.mock('@/shared/composables/useToast', () => ({ useToast: () => toast }));
vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    bloquearUsuario: vi.fn<(id: string) => Promise<unknown>>(),
    desbloquearUsuario: vi.fn<(id: string) => Promise<unknown>>(),
  },
}));

function vista(sobrescribir: Partial<VistaBloqueo> = {}): VistaBloqueo {
  return {
    tieneCuenta: true,
    estadoCuenta: 'ACTIVA',
    accion: 'BLOQUEAR',
    permitido: true,
    motivo: null,
    avisaSinDirector: false,
    ...sobrescribir,
  };
}

describe('useBloqueoUsuario', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    confirmar.mockReset();
    toast.exito.mockReset();
    toast.error.mockReset();
    vi.mocked(usuariosService.bloquearUsuario).mockReset();
    vi.mocked(usuariosService.desbloquearUsuario).mockReset();
  });

  it('CA-65 y CA-69: pide confirmar con el nombre, bloquea, avisa del éxito y devuelve true', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });

    const hecho = await useBloqueoUsuario().cambiarBloqueo('p1', 'Ana Quispe', vista());

    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: '¿Bloquear a Ana Quispe?', peligro: true }),
    );
    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith('p1');
    expect(toast.exito).toHaveBeenCalledWith('Se bloqueó a Ana Quispe.');
    expect(hecho).toBe(true);
  });

  it('CA-65: si es el único Director, la confirmación lleva el aviso', async () => {
    confirmar.mockResolvedValue(false);

    await useBloqueoUsuario().cambiarBloqueo('p1', 'Rosa Díaz', vista({ avisaSinDirector: true }));

    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({
        mensaje: expect.stringContaining('El colegio se quedará sin Director activo.'),
      }),
    );
  });

  it('CA-66: desbloquear pide su propia confirmación y llama al desbloqueo', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.desbloquearUsuario).mockResolvedValue({ estadoCuenta: 'ACTIVA' });

    const hecho = await useBloqueoUsuario().cambiarBloqueo(
      'p1',
      'Ana Quispe',
      vista({ accion: 'DESBLOQUEAR', estadoCuenta: 'BLOQUEADA' }),
    );

    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: '¿Desbloquear a Ana Quispe?' }),
    );
    expect(usuariosService.desbloquearUsuario).toHaveBeenCalledWith('p1');
    expect(toast.exito).toHaveBeenCalledWith('Se desbloqueó a Ana Quispe.');
    expect(hecho).toBe(true);
  });

  it('cancelar la confirmación no llama al servidor ni avisa', async () => {
    confirmar.mockResolvedValue(false);

    const hecho = await useBloqueoUsuario().cambiarBloqueo('p1', 'Ana Quispe', vista());

    expect(hecho).toBe(false);
    expect(usuariosService.bloquearUsuario).not.toHaveBeenCalled();
    expect(toast.exito).not.toHaveBeenCalled();
  });

  it('CA-70: si el servidor rechaza, muestra su mensaje y devuelve false', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.bloquearUsuario).mockRejectedValue(new Error('fallo de red'));

    const hecho = await useBloqueoUsuario().cambiarBloqueo('p1', 'Ana Quispe', vista());

    expect(hecho).toBe(false);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.exito).not.toHaveBeenCalled();
  });

  it('sin acción disponible no hace nada', async () => {
    const hecho = await useBloqueoUsuario().cambiarBloqueo(
      'p1',
      'Ana Quispe',
      vista({ accion: null, permitido: false }),
    );

    expect(hecho).toBe(false);
    expect(confirmar).not.toHaveBeenCalled();
  });
});
