import axios from 'axios';

import type { ApiError } from './tipos';

export type CategoriaError = 'validacion' | 'reglaNegocio' | 'permiso' | 'sesion' | 'operacion';

export interface ErrorInterpretado {
  categoria: CategoriaError;
  /** Mensaje principal, en español y apto para mostrar al usuario. */
  mensaje: string;
  /** Detalle por campo o por regla cuando el servidor devuelve varios mensajes. */
  detalles: string[];
}

const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Revise su conexión e intente nuevamente.';
const MENSAJE_TIEMPO_AGOTADO = 'La operación tardó demasiado. Intente nuevamente.';
const MENSAJE_SERVIDOR = 'Ocurrió un problema en el servidor. Intente nuevamente más tarde.';
const MENSAJE_INESPERADO = 'Ocurrió un error inesperado. Intente nuevamente.';

/** Mensajes del servidor, sin vacíos. Se aceptan porque el backend responde en español sin trazas. */
function extraerMensajes(datos: unknown): string[] {
  if (typeof datos !== 'object' || datos === null) {
    return [];
  }
  const { message } = datos as Partial<ApiError>;
  const mensajes = Array.isArray(message) ? message : [message];
  return mensajes.filter(
    (texto): texto is string => typeof texto === 'string' && texto.trim().length > 0,
  );
}

/**
 * Código estable que el servidor envía en un error de regla de negocio (`CRUCE`,
 * `HORARIO_MODIFICADO`, etc.), o `null` si el error no lo trae. Permite a una pantalla reaccionar
 * a un caso concreto sin comparar mensajes de texto.
 */
export function obtenerCodigoError(error: unknown): string | null {
  if (!axios.isAxiosError(error) || typeof error.response?.data !== 'object') {
    return null;
  }
  const { codigo } = (error.response.data ?? {}) as Partial<ApiError>;
  return typeof codigo === 'string' ? codigo : null;
}

/** Datos del conflicto que acompañan al código de un error de negocio, o `undefined` si no hay. */
export function obtenerDetalleError(error: unknown): unknown {
  if (!axios.isAxiosError(error) || typeof error.response?.data !== 'object') {
    return undefined;
  }
  return ((error.response.data ?? {}) as Partial<ApiError>).detalle;
}

/** Cómo se clasifica un estado HTTP de error y qué se dice cuando el servidor no manda mensaje. */
interface ReglaPorEstado {
  categoria: CategoriaError;
  mensajePorDefecto: string;
  /** Si es verdadero, los mensajes del servidor se devuelven como detalle por campo o por regla. */
  conDetalles: boolean;
}

const REGLA_DE_NEGOCIO: ReglaPorEstado = {
  categoria: 'reglaNegocio',
  mensajePorDefecto: 'La operación no se pudo completar porque no cumple una regla del sistema.',
  conDetalles: true,
};

const REGLAS_POR_ESTADO = new Map<number, ReglaPorEstado>([
  [
    400,
    {
      categoria: 'validacion',
      mensajePorDefecto: 'Revise los datos ingresados e intente nuevamente.',
      conDetalles: true,
    },
  ],
  [
    401,
    {
      categoria: 'sesion',
      mensajePorDefecto: 'Su sesión no es válida. Inicie sesión nuevamente.',
      conDetalles: false,
    },
  ],
  [
    403,
    {
      categoria: 'permiso',
      mensajePorDefecto: 'No tiene permisos para realizar esta acción.',
      conDetalles: false,
    },
  ],
  [
    404,
    {
      categoria: 'operacion',
      mensajePorDefecto: 'No se encontró la información solicitada.',
      conDetalles: false,
    },
  ],
  [
    429,
    {
      categoria: 'operacion',
      mensajePorDefecto: 'Demasiadas solicitudes. Intente nuevamente en unos minutos.',
      conDetalles: false,
    },
  ],
  [409, REGLA_DE_NEGOCIO],
  [422, REGLA_DE_NEGOCIO],
]);

const REGLA_POR_DEFECTO: ReglaPorEstado = {
  categoria: 'operacion',
  mensajePorDefecto: 'No se pudo completar la operación. Intente nuevamente.',
  conDetalles: false,
};

/** Error sin respuesta del servidor: se agotó el tiempo de espera o no hay conexión. */
function errorSinRespuesta(codigo: string | undefined): ErrorInterpretado {
  const mensaje =
    codigo === 'ECONNABORTED' || codigo === 'ETIMEDOUT'
      ? MENSAJE_TIEMPO_AGOTADO
      : MENSAJE_SIN_CONEXION;
  return { categoria: 'operacion', mensaje, detalles: [] };
}

/** Error 4xx: se clasifica por su estado y se muestra el primer mensaje del servidor, si lo hay. */
function errorDeRespuesta(status: number, mensajes: string[]): ErrorInterpretado {
  const regla = REGLAS_POR_ESTADO.get(status) ?? REGLA_POR_DEFECTO;
  return {
    categoria: regla.categoria,
    mensaje: mensajes[0] ?? regla.mensajePorDefecto,
    detalles: regla.conDetalles && mensajes.length > 1 ? mensajes : [],
  };
}

/**
 * Convierte cualquier error de una llamada a la API en un mensaje entendible para el usuario y lo
 * clasifica. Nunca expone texto técnico: un error del servidor (5xx) o uno que no viene de la API se
 * reemplaza por un mensaje genérico.
 */
export function interpretarErrorApi(error: unknown): ErrorInterpretado {
  if (!axios.isAxiosError(error)) {
    return { categoria: 'operacion', mensaje: MENSAJE_INESPERADO, detalles: [] };
  }
  if (error.response === undefined) {
    return errorSinRespuesta(error.code);
  }

  const { status, data } = error.response;
  if (status >= 500) {
    return { categoria: 'operacion', mensaje: MENSAJE_SERVIDOR, detalles: [] };
  }
  return errorDeRespuesta(status, extraerMensajes(data));
}
