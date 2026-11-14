import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it } from 'vitest';

import { interpretarErrorApi, obtenerCodigoError, obtenerDetalleError } from '../errores';

const configuracion = { headers: {} } as InternalAxiosRequestConfig;

function errorConRespuesta(status: number, data?: unknown): AxiosError {
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, configuracion, null, {
    status,
    statusText: '',
    headers: {},
    config: configuracion,
    data,
  });
}

describe('interpretarErrorApi', () => {
  it('trata un 400 como validación y usa el mensaje del servidor', () => {
    const resultado = interpretarErrorApi(
      errorConRespuesta(400, { statusCode: 400, message: 'El correo no es válido' }),
    );

    expect(resultado.categoria).toBe('validacion');
    expect(resultado.mensaje).toBe('El correo no es válido');
    expect(resultado.detalles).toEqual([]);
  });

  it('conserva la lista de mensajes de validación como detalles', () => {
    const resultado = interpretarErrorApi(
      errorConRespuesta(400, { message: ['El correo es obligatorio', 'La clave es obligatoria'] }),
    );

    expect(resultado.mensaje).toBe('El correo es obligatorio');
    expect(resultado.detalles).toEqual(['El correo es obligatorio', 'La clave es obligatoria']);
  });

  it('usa un mensaje propio cuando un 400 no trae mensaje', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(400, {}));

    expect(resultado.categoria).toBe('validacion');
    expect(resultado.mensaje).toBe('Revise los datos ingresados e intente nuevamente.');
  });

  it('trata un 429 como operación con el aviso de demasiadas solicitudes', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(429));

    expect(resultado.categoria).toBe('operacion');
    expect(resultado.mensaje).toBe('Demasiadas solicitudes. Intente nuevamente en unos minutos.');
  });

  it('en un 429 respeta el mensaje del servidor', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(429, { message: 'Intente más tarde' }));

    expect(resultado.mensaje).toBe('Intente más tarde');
  });

  it('clasifica un 401 como sesión', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(401));

    expect(resultado.categoria).toBe('sesion');
    expect(resultado.mensaje).toBe('Su sesión no es válida. Inicie sesión nuevamente.');
  });

  it('en un 401 respeta el mensaje del servidor, como credenciales incorrectas', () => {
    const resultado = interpretarErrorApi(
      errorConRespuesta(401, { message: 'Credenciales inválidas' }),
    );

    expect(resultado.mensaje).toBe('Credenciales inválidas');
  });

  it('clasifica un 403 como permiso', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(403));

    expect(resultado.categoria).toBe('permiso');
    expect(resultado.mensaje).toBe('No tiene permisos para realizar esta acción.');
  });

  it('clasifica un 404 como operación', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(404));

    expect(resultado.categoria).toBe('operacion');
    expect(resultado.mensaje).toBe('No se encontró la información solicitada.');
  });

  it.each([409, 422])('clasifica un %i como regla de negocio y muestra el motivo', (status) => {
    const resultado = interpretarErrorApi(
      errorConRespuesta(status, { message: 'El docente ya tiene una clase en ese horario' }),
    );

    expect(resultado.categoria).toBe('reglaNegocio');
    expect(resultado.mensaje).toBe('El docente ya tiene una clase en ese horario');
  });

  it('un 409 sin mensaje usa el texto de regla del sistema y conserva la lista como detalles', () => {
    const sinMensaje = interpretarErrorApi(errorConRespuesta(409));
    expect(sinMensaje.mensaje).toBe(
      'La operación no se pudo completar porque no cumple una regla del sistema.',
    );
    expect(sinMensaje.detalles).toEqual([]);

    const conLista = interpretarErrorApi(errorConRespuesta(422, { message: ['uno', 'dos'] }));
    expect(conLista.detalles).toEqual(['uno', 'dos']);
  });

  it('un 401, un 403 y un 404 no devuelven detalles aunque el servidor mande varios mensajes', () => {
    for (const status of [401, 403, 404]) {
      const resultado = interpretarErrorApi(errorConRespuesta(status, { message: ['a', 'b'] }));
      expect(resultado.detalles).toEqual([]);
      expect(resultado.mensaje).toBe('a');
    }
  });

  it('un estado 4xx sin regla propia es una operación fallida con su mensaje o uno genérico', () => {
    expect(interpretarErrorApi(errorConRespuesta(429, { message: 'Demasiadas' }))).toEqual({
      categoria: 'operacion',
      mensaje: 'Demasiadas',
      detalles: [],
    });
    expect(interpretarErrorApi(errorConRespuesta(418)).mensaje).toBe(
      'No se pudo completar la operación. Intente nuevamente.',
    );
  });

  it('sin mensaje, un 401 y un 403 usan su texto propio', () => {
    expect(interpretarErrorApi(errorConRespuesta(401)).mensaje).toBe(
      'Su sesión no es válida. Inicie sesión nuevamente.',
    );
    expect(interpretarErrorApi(errorConRespuesta(403)).mensaje).toBe(
      'No tiene permisos para realizar esta acción.',
    );
  });

  it('nunca muestra el texto de un error del servidor (5xx)', () => {
    const resultado = interpretarErrorApi(
      errorConRespuesta(500, { message: 'PrismaClientKnownRequestError: connection refused' }),
    );

    expect(resultado.categoria).toBe('operacion');
    expect(resultado.mensaje).toBe(
      'Ocurrió un problema en el servidor. Intente nuevamente más tarde.',
    );
    expect(resultado.mensaje).not.toContain('Prisma');
  });

  it('ignora mensajes vacíos o que no son texto', () => {
    const resultado = interpretarErrorApi(errorConRespuesta(409, { message: ['  ', 42] }));

    expect(resultado.mensaje).toBe(
      'La operación no se pudo completar porque no cumple una regla del sistema.',
    );
  });

  it('avisa que no hay conexión cuando no hay respuesta del servidor', () => {
    const resultado = interpretarErrorApi(
      new AxiosError('Network Error', AxiosError.ERR_NETWORK, configuracion),
    );

    expect(resultado.categoria).toBe('operacion');
    expect(resultado.mensaje).toBe(
      'No se pudo conectar con el servidor. Revise su conexión e intente nuevamente.',
    );
  });

  it('avisa que la operación tardó demasiado cuando se agota el tiempo', () => {
    const resultado = interpretarErrorApi(
      new AxiosError('timeout', AxiosError.ECONNABORTED, configuracion),
    );

    expect(resultado.mensaje).toBe('La operación tardó demasiado. Intente nuevamente.');
  });

  it('da un mensaje genérico para errores que no vienen de la API', () => {
    const resultado = interpretarErrorApi(new TypeError('x is not a function'));

    expect(resultado.categoria).toBe('operacion');
    expect(resultado.mensaje).toBe('Ocurrió un error inesperado. Intente nuevamente.');
  });
});

describe('obtenerCodigoError y obtenerDetalleError', () => {
  it('devuelven el código y el detalle que envía el servidor', () => {
    const error = errorConRespuesta(409, {
      statusCode: 409,
      message: 'Hay un cruce de horario',
      codigo: 'CRUCE',
      detalle: [{ tipo: 'DOCENTE' }],
    });

    expect(obtenerCodigoError(error)).toBe('CRUCE');
    expect(obtenerDetalleError(error)).toEqual([{ tipo: 'DOCENTE' }]);
  });

  it('devuelven null y undefined cuando el error no trae código', () => {
    const error = errorConRespuesta(409, { statusCode: 409, message: 'Conflicto' });

    expect(obtenerCodigoError(error)).toBeNull();
    expect(obtenerDetalleError(error)).toBeUndefined();
  });

  it('devuelven null y undefined si no hay respuesta o el error no es de la API', () => {
    const sinRespuesta = new AxiosError('red', AxiosError.ERR_NETWORK, configuracion);

    expect(obtenerCodigoError(sinRespuesta)).toBeNull();
    expect(obtenerCodigoError(new Error('x'))).toBeNull();
    expect(obtenerDetalleError(new Error('x'))).toBeUndefined();
  });

  it('ignoran un cuerpo que no es un objeto', () => {
    expect(obtenerCodigoError(errorConRespuesta(502, 'Bad Gateway'))).toBeNull();
    expect(obtenerCodigoError(errorConRespuesta(409, null))).toBeNull();
  });
});
