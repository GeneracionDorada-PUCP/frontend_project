import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { obtenerMiHorario } from '@/modules/horarios/services/miHorarioService';
import type { VistaMiHorario } from '@/modules/horarios/types/MiHorario';

import { useMiHorarioStore } from '../stores/miHorarioStore';
import { vistaMiHorarioDePrueba } from './miHorarioDePrueba';

vi.mock('@/modules/horarios/services/miHorarioService', () => ({
  obtenerMiHorario: vi.fn<(anioEscolarId?: string) => Promise<unknown>>(),
}));

describe('useMiHorarioStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(obtenerMiHorario).mockReset();
  });

  it('empieza sin datos, sin cargar y sin error', () => {
    const store = useMiHorarioStore();

    expect(store.vista).toBeNull();
    expect(store.cargando).toBe(false);
    expect(store.error).toBeNull();
  });

  it('cargar guarda la vista y marca cargando mientras espera', async () => {
    const vista = vistaMiHorarioDePrueba();
    let terminar: (valor: VistaMiHorario) => void = () => undefined;
    vi.mocked(obtenerMiHorario).mockReturnValue(
      new Promise<VistaMiHorario>((resolver) => (terminar = resolver)),
    );
    const store = useMiHorarioStore();

    const promesa = store.cargar();
    expect(store.cargando).toBe(true);
    terminar(vista);
    await promesa;

    expect(store.cargando).toBe(false);
    expect(store.vista).toEqual(vista);
    expect(obtenerMiHorario).toHaveBeenCalledWith(undefined);
  });

  it('cargar con un año lo pide al servicio', async () => {
    vi.mocked(obtenerMiHorario).mockResolvedValue(vistaMiHorarioDePrueba());

    await useMiHorarioStore().cargar('a25');

    expect(obtenerMiHorario).toHaveBeenCalledWith('a25');
  });

  it('si falla, guarda un mensaje de error y deja de cargar', async () => {
    vi.mocked(obtenerMiHorario).mockRejectedValue(new Error('sin conexión'));
    const store = useMiHorarioStore();

    await store.cargar();

    expect(store.cargando).toBe(false);
    expect(store.error).toBeTruthy();
    expect(store.vista).toBeNull();
  });

  it('una carga posterior correcta limpia el error', async () => {
    vi.mocked(obtenerMiHorario).mockRejectedValueOnce(new Error('sin conexión'));
    vi.mocked(obtenerMiHorario).mockResolvedValueOnce(vistaMiHorarioDePrueba());
    const store = useMiHorarioStore();

    await store.cargar();
    await store.cargar();

    expect(store.error).toBeNull();
    expect(store.vista).not.toBeNull();
  });

  it('cambiarAnio vuelve a cargar con ese año', async () => {
    vi.mocked(obtenerMiHorario).mockResolvedValue(vistaMiHorarioDePrueba({ anioEscolarId: 'a25' }));
    const store = useMiHorarioStore();

    await store.cambiarAnio('a25');

    expect(obtenerMiHorario).toHaveBeenCalledWith('a25');
    expect(store.vista?.anioEscolarId).toBe('a25');
  });
});
