import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DocenteItem } from '../../types/usuarios';
import { usuariosService } from '../../services/usuariosService';
import { useActivoDocente } from '../useActivoDocente';

const confirmar = vi.hoisted(() => vi.fn<(opciones: unknown) => Promise<boolean>>());
const toast = vi.hoisted(() => ({
  exito: vi.fn<(m: string) => void>(),
  error: vi.fn<(m: string) => void>(),
}));

vi.mock('@/shared/composables/useConfirmar', () => ({ useConfirmar: () => confirmar }));
vi.mock('@/shared/composables/useToast', () => ({ useToast: () => toast }));
vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    actualizarDocente: vi.fn<(id: string, payload: unknown) => Promise<unknown>>(),
  },
}));

describe('useActivoDocente', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    confirmar.mockReset();
    toast.exito.mockReset();
    toast.error.mockReset();
    vi.mocked(usuariosService.actualizarDocente).mockReset();
  });

  it('CA-77: confirmado, inactiva al docente, avisa del éxito y devuelve true', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue({} as DocenteItem);

    const hecho = await useActivoDocente().cambiarActivo('doc-1', 'Ana Quispe', true);

    expect(confirmar).toHaveBeenCalledWith(
      expect.objectContaining({ titulo: '¿Inactivar a Ana Quispe?' }),
    );
    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith('doc-1', { activo: false });
    expect(toast.exito).toHaveBeenCalledWith('Ana Quispe quedó inactivo.');
    expect(hecho).toBe(true);
  });

  it('CA-77: confirmado, activa a un docente inactivo', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.actualizarDocente).mockResolvedValue({} as DocenteItem);

    await useActivoDocente().cambiarActivo('doc-1', 'Ana Quispe', false);

    expect(usuariosService.actualizarDocente).toHaveBeenCalledWith('doc-1', { activo: true });
    expect(toast.exito).toHaveBeenCalledWith('Ana Quispe quedó activo.');
  });

  it('cancelar la confirmación no cambia nada', async () => {
    confirmar.mockResolvedValue(false);

    const hecho = await useActivoDocente().cambiarActivo('doc-1', 'Ana Quispe', true);

    expect(hecho).toBe(false);
    expect(usuariosService.actualizarDocente).not.toHaveBeenCalled();
    expect(toast.exito).not.toHaveBeenCalled();
  });

  it('si el servidor rechaza, avisa del error y devuelve false', async () => {
    confirmar.mockResolvedValue(true);
    vi.mocked(usuariosService.actualizarDocente).mockRejectedValue(new Error('sin conexión'));

    const hecho = await useActivoDocente().cambiarActivo('doc-1', 'Ana Quispe', true);

    expect(hecho).toBe(false);
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.exito).not.toHaveBeenCalled();
  });
});
