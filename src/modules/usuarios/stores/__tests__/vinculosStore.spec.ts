import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import type { PayloadRegistrarEstudiante } from '../../types/usuarios';
import { useVinculosStore } from '../vinculosStore';

vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    buscarApoderados: vi.fn<(q: string) => Promise<unknown>>(),
    buscarEstudiantes: vi.fn<(q: string) => Promise<unknown>>(),
    registrarEstudiante: vi.fn<(payload: unknown) => Promise<unknown>>(),
  },
}));

const PAYLOAD: PayloadRegistrarEstudiante = {
  estudiante: {
    nombres: 'Luis',
    apellidoPaterno: 'Pérez',
    dni: '71234567',
    fechaNacimiento: '2012-03-01',
    genero: 'Masculino',
  },
  apoderados: [{ apoderadoId: 'a1', parentesco: 'MADRE', esPrincipal: true }],
};

describe('useVinculosStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('CA-32: buscarApoderados devuelve la lista del servicio', async () => {
    vi.mocked(usuariosService.buscarApoderados).mockResolvedValue([{ apoderadoId: 'a1' }] as never);
    const store = useVinculosStore();

    expect(await store.buscarApoderados('marta')).toEqual([{ apoderadoId: 'a1' }]);
    expect(usuariosService.buscarApoderados).toHaveBeenCalledWith('marta');
  });

  it('CA-32: con menos de 2 caracteres no consulta y devuelve vacío', async () => {
    const store = useVinculosStore();

    expect(await store.buscarApoderados(' a ')).toEqual([]);
    expect(await store.buscarEstudiantes('')).toEqual([]);
    expect(usuariosService.buscarApoderados).not.toHaveBeenCalled();
    expect(usuariosService.buscarEstudiantes).not.toHaveBeenCalled();
  });

  it('CA-32: si la búsqueda falla devuelve vacío y deja el mensaje', async () => {
    vi.mocked(usuariosService.buscarEstudiantes).mockRejectedValue(new Error('sin red'));
    const store = useVinculosStore();

    expect(await store.buscarEstudiantes('7123')).toEqual([]);
    expect(store.mensajeBusqueda).toBeTruthy();
  });

  it('CA-25: registrarEstudiante devuelve lo creado y marca guardando mientras dura', async () => {
    let resolver!: (valor: unknown) => void;
    vi.mocked(usuariosService.registrarEstudiante).mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }) as never,
    );
    const store = useVinculosStore();

    const pendiente = store.registrarEstudiante(PAYLOAD);
    expect(store.guardando).toBe(true);
    resolver({ estudianteId: 'e1', cuentasPendientes: [] });
    const resultado = await pendiente;

    expect(store.guardando).toBe(false);
    expect(resultado).toMatchObject({ estudianteId: 'e1' });
  });

  it('CA-26: si el servidor rechaza el alta devuelve null y deja su mensaje', async () => {
    vi.mocked(usuariosService.registrarEstudiante).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: 'Ya existe una persona registrada con el DNI 71234567' },
      },
    });
    const store = useVinculosStore();

    const resultado = await store.registrarEstudiante(PAYLOAD);

    expect(resultado).toBeNull();
    expect(store.mensaje).toContain('Ya existe una persona registrada con el DNI 71234567');
    expect(store.guardando).toBe(false);
  });
});
