import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { obtenerNombreInstitucion } from '@/shared/services/institucionService';

import {
  CLAVE_NOMBRE_GUARDADO,
  NOMBRE_RESPALDO,
  useInstitucionStore,
} from '../useInstitucionStore';

vi.mock('@/shared/services/institucionService', () => ({
  obtenerNombreInstitucion: vi.fn<() => Promise<string>>(),
}));

describe('useInstitucionStore', () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vi.mocked(obtenerNombreInstitucion).mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sin nada guardado en el navegador, parte de «Colegio»', () => {
    expect(useInstitucionStore().nombre).toBe(NOMBRE_RESPALDO);
    expect(NOMBRE_RESPALDO).toBe('Colegio');
  });

  it('con un nombre guardado en el navegador, parte de ese nombre', () => {
    localStorage.setItem(CLAVE_NOMBRE_GUARDADO, 'Colegio Santa Rosa');

    expect(useInstitucionStore().nombre).toBe('Colegio Santa Rosa');
  });

  it('cargar actualiza el nombre y lo guarda en el navegador', async () => {
    vi.mocked(obtenerNombreInstitucion).mockResolvedValue('Colegio San Martín');
    const store = useInstitucionStore();

    await store.cargar();

    expect(store.nombre).toBe('Colegio San Martín');
    expect(localStorage.getItem(CLAVE_NOMBRE_GUARDADO)).toBe('Colegio San Martín');
  });

  it('si el servidor falla, cargar no lanza y deja el nombre como estaba', async () => {
    localStorage.setItem(CLAVE_NOMBRE_GUARDADO, 'Colegio Santa Rosa');
    vi.mocked(obtenerNombreInstitucion).mockRejectedValue(new Error('sin conexión'));
    const store = useInstitucionStore();

    await expect(store.cargar()).resolves.toBeUndefined();

    expect(store.nombre).toBe('Colegio Santa Rosa');
  });

  it('si el servidor falla y no hay nada guardado, queda «Colegio»', async () => {
    vi.mocked(obtenerNombreInstitucion).mockRejectedValue(new Error('404'));
    const store = useInstitucionStore();

    await store.cargar();

    expect(store.nombre).toBe(NOMBRE_RESPALDO);
  });

  it('si el navegador no deja leer su almacenamiento, no lanza y usa «Colegio»', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('almacenamiento bloqueado');
    });

    expect(useInstitucionStore().nombre).toBe(NOMBRE_RESPALDO);
  });

  it('si el navegador no deja guardar, cargar no lanza y el nombre queda en memoria', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('almacenamiento lleno');
    });
    vi.mocked(obtenerNombreInstitucion).mockResolvedValue('Colegio San Martín');
    const store = useInstitucionStore();

    await expect(store.cargar()).resolves.toBeUndefined();

    expect(store.nombre).toBe('Colegio San Martín');
  });
});
