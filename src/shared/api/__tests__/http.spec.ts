import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TIEMPO_ESPERA_MS, configurarSesionHttp, http } from '../http';

function crearRespuesta(config: InternalAxiosRequestConfig, status: number): AxiosResponse {
  return { data: {}, status, statusText: '', headers: {}, config };
}

describe('http', () => {
  const adaptadorOriginal = http.defaults.adapter;

  afterEach(() => {
    http.defaults.adapter = adaptadorOriginal;
    configurarSesionHttp({ obtenerToken: () => null, alSesionInvalida: () => undefined });
  });

  it('usa el tiempo máximo de espera definido por defecto', () => {
    expect(http.defaults.timeout).toBe(TIEMPO_ESPERA_MS);
  });

  it('agrega el token en la cabecera Authorization', async () => {
    let autorizacion: unknown;
    http.defaults.adapter = async (config) => {
      autorizacion = config.headers.Authorization;
      return crearRespuesta(config, 200);
    };
    configurarSesionHttp({
      obtenerToken: () => 'token-de-prueba',
      alSesionInvalida: vi.fn<() => void>(),
    });

    await http.get('/prueba');

    expect(autorizacion).toBe('Bearer token-de-prueba');
  });

  it('no agrega Authorization cuando no hay sesión', async () => {
    let autorizacion: unknown = 'sin-evaluar';
    http.defaults.adapter = async (config) => {
      autorizacion = config.headers.Authorization;
      return crearRespuesta(config, 200);
    };
    configurarSesionHttp({ obtenerToken: () => null, alSesionInvalida: vi.fn<() => void>() });

    await http.get('/prueba');

    expect(autorizacion).toBeUndefined();
  });

  it('avisa que la sesión es inválida ante un 401 y relanza el error', async () => {
    http.defaults.adapter = async (config) => {
      throw new AxiosError(
        'No autorizado',
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        crearRespuesta(config, 401),
      );
    };
    const alSesionInvalida = vi.fn<() => void>();
    configurarSesionHttp({ obtenerToken: () => 'token-de-prueba', alSesionInvalida });

    await expect(http.get('/prueba')).rejects.toBeInstanceOf(AxiosError);
    expect(alSesionInvalida).toHaveBeenCalledOnce();
  });

  it('usa /api como dirección base cuando no hay VITE_API_URL', async () => {
    vi.stubEnv('VITE_API_URL', undefined);
    vi.resetModules();

    const { http: httpSinEntorno } = await import('../http');

    expect(httpSinEntorno.defaults.baseURL).toBe('/api');
    vi.unstubAllEnvs();
  });

  it('ante un 401 entrega el token que se envió y el código que dio el servidor', async () => {
    http.defaults.adapter = async (config) => {
      throw new AxiosError('No autorizado', AxiosError.ERR_BAD_REQUEST, config, null, {
        ...crearRespuesta(config, 401),
        data: { message: 'La sesión fue cerrada', codigo: 'SESION_CERRADA' },
      });
    };
    const alSesionInvalida = vi.fn<(token: string | null, codigo?: string) => void>();
    configurarSesionHttp({ obtenerToken: () => 'token-enviado', alSesionInvalida });

    await expect(http.get('/prueba')).rejects.toBeInstanceOf(AxiosError);

    expect(alSesionInvalida).toHaveBeenCalledExactlyOnceWith('token-enviado', 'SESION_CERRADA');
  });

  it('ante un 401 sin token enviado (por ejemplo, una clave errónea) entrega null', async () => {
    http.defaults.adapter = async (config) => {
      throw new AxiosError(
        'No autorizado',
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        crearRespuesta(config, 401),
      );
    };
    const alSesionInvalida = vi.fn<(token: string | null, codigo?: string) => void>();
    configurarSesionHttp({ obtenerToken: () => null, alSesionInvalida });

    await expect(http.get('/prueba')).rejects.toBeInstanceOf(AxiosError);

    expect(alSesionInvalida).toHaveBeenCalledExactlyOnceWith(null, undefined);
  });
});
