import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';

import { useErrorApi } from '../useErrorApi';

const configuracion = { headers: {} } as InternalAxiosRequestConfig;

function errorConEstado(status: number, message: string): AxiosError {
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, configuracion, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracion,
    data: { message },
  });
}

describe('useErrorApi', () => {
  it('empieza sin error', () => {
    const { categoria, mensaje, detalles } = useErrorApi();

    expect(categoria.value).toBeNull();
    expect(mensaje.value).toBe('');
    expect(detalles.value).toEqual([]);
  });

  it('guarda el mensaje del error recibido', () => {
    const { categoria, mensaje, manejarError } = useErrorApi();

    manejarError(errorConEstado(403, 'No puede aprobar este horario'));

    expect(categoria.value).toBe('permiso');
    expect(mensaje.value).toBe('No puede aprobar este horario');
  });

  it('usa el tipo error para la mayoría de categorías', () => {
    const { tipoAlerta, manejarError } = useErrorApi();

    manejarError(errorConEstado(400, 'Dato inválido'));

    expect(tipoAlerta.value).toBe('error');
  });

  it('usa el tipo advertencia para las reglas de negocio', () => {
    const { tipoAlerta, manejarError } = useErrorApi();

    manejarError(errorConEstado(409, 'El horario ya está aprobado'));

    expect(tipoAlerta.value).toBe('advertencia');
  });

  it('limpia el error mostrado', () => {
    const { categoria, mensaje, manejarError, limpiarError } = useErrorApi();
    manejarError(errorConEstado(409, 'El horario ya está aprobado'));

    limpiarError();

    expect(categoria.value).toBeNull();
    expect(mensaje.value).toBe('');
  });

  it('cada llamada tiene su propio estado', () => {
    const primero = useErrorApi();
    const segundo = useErrorApi();

    primero.manejarError(errorConEstado(409, 'Regla'));

    expect(segundo.mensaje.value).toBe('');
  });
});
