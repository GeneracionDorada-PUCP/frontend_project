import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usuariosService } from '../../services/usuariosService';
import type { VistaBloqueo } from '../../types/usuarios';
import { useBloqueoStore } from '../bloqueoStore';

vi.mock('../../services/usuariosService', () => ({
  usuariosService: {
    obtenerBloqueo: vi.fn<(personaId: string) => Promise<unknown>>(),
    bloquearUsuario: vi.fn<(personaId: string) => Promise<unknown>>(),
    desbloquearUsuario: vi.fn<(personaId: string) => Promise<unknown>>(),
  },
}));

const PERSONA = 'p1';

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

/** Error de axios con el estado y el cuerpo indicados, como lo deja la instancia `http`. */
function errorHttp(status: number, mensaje: string): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const respuesta = {
    status,
    data: { statusCode: status, message: mensaje },
    statusText: '',
    headers: {},
    config,
  } as AxiosResponse;
  return new AxiosError('fallo', AxiosError.ERR_BAD_REQUEST, config, null, respuesta);
}

describe('useBloqueoStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.mocked(usuariosService.obtenerBloqueo).mockReset();
    vi.mocked(usuariosService.bloquearUsuario).mockReset();
    vi.mocked(usuariosService.desbloquearUsuario).mockReset();
  });

  it('cargar guarda la vista de la cuenta y deja de cargar', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(vista());
    const store = useBloqueoStore();

    await store.cargar(PERSONA);

    expect(usuariosService.obtenerBloqueo).toHaveBeenCalledWith(PERSONA);
    expect(store.vista).toEqual(vista());
    expect(store.cargando).toBe(false);
    expect(store.error).toBeNull();
  });

  it('cargar descarta la vista de otra persona mientras llega la nueva', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValueOnce(
      vista({ accion: 'DESBLOQUEAR' }),
    );
    const store = useBloqueoStore();
    await store.cargar('otra');

    let resolver: (valor: VistaBloqueo) => void = () => undefined;
    vi.mocked(usuariosService.obtenerBloqueo).mockReturnValueOnce(
      new Promise<VistaBloqueo>((r) => (resolver = r)),
    );
    const pendiente = store.cargar(PERSONA);

    expect(store.vista).toBeNull();
    expect(store.cargando).toBe(true);
    resolver(vista());
    await pendiente;
    expect(store.vista).toEqual(vista());
  });

  it('un fallo al cargar deja el mensaje del servidor en error y la vista vacía', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockRejectedValue(
      errorHttp(404, 'No se encontró a la persona'),
    );
    const store = useBloqueoStore();

    await store.cargar(PERSONA);

    expect(store.vista).toBeNull();
    expect(store.error).toBe('No se encontró a la persona');
  });

  it('CA-39 y CA-69: bloquear devuelve true y deja de procesar', async () => {
    vi.mocked(usuariosService.bloquearUsuario).mockResolvedValue({
      estadoCuenta: 'BLOQUEADA',
      advertencias: [],
    });
    const store = useBloqueoStore();

    const hecho = await store.bloquear(PERSONA);

    expect(hecho).toBe(true);
    expect(usuariosService.bloquearUsuario).toHaveBeenCalledWith(PERSONA);
    expect(store.procesando).toBe(false);
    expect(store.error).toBeNull();
  });

  it('CA-46: desbloquear devuelve true', async () => {
    vi.mocked(usuariosService.desbloquearUsuario).mockResolvedValue({ estadoCuenta: 'ACTIVA' });
    const store = useBloqueoStore();

    expect(await store.desbloquear(PERSONA)).toBe(true);
    expect(usuariosService.desbloquearUsuario).toHaveBeenCalledWith(PERSONA);
  });

  it('CA-70: un rechazo del servidor deja su mensaje en error y devuelve false', async () => {
    vi.mocked(usuariosService.bloquearUsuario).mockRejectedValue(
      errorHttp(422, 'Es el único administrador activo: no se puede bloquear.'),
    );
    const store = useBloqueoStore();

    const hecho = await store.bloquear(PERSONA);

    expect(hecho).toBe(false);
    expect(store.error).toBe('Es el único administrador activo: no se puede bloquear.');
    expect(store.procesando).toBe(false);
  });

  it('limpiar vacía la vista y el error', async () => {
    vi.mocked(usuariosService.obtenerBloqueo).mockResolvedValue(vista());
    const store = useBloqueoStore();
    await store.cargar(PERSONA);

    store.limpiar();

    expect(store.vista).toBeNull();
    expect(store.error).toBeNull();
  });
});
