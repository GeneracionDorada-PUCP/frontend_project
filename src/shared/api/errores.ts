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
    const mensaje =
      error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
        ? MENSAJE_TIEMPO_AGOTADO
        : MENSAJE_SIN_CONEXION;
    return { categoria: 'operacion', mensaje, detalles: [] };
  }

  const { status, data } = error.response;
  const mensajes = extraerMensajes(data);
  const [primero] = mensajes;
  const detalles = mensajes.length > 1 ? mensajes : [];

  if (status >= 500) {
    return { categoria: 'operacion', mensaje: MENSAJE_SERVIDOR, detalles: [] };
  }

  switch (status) {
    case 400:
      return {
        categoria: 'validacion',
        mensaje: primero ?? 'Revise los datos ingresados e intente nuevamente.',
        detalles,
      };
    case 401:
      return {
        categoria: 'sesion',
        mensaje: primero ?? 'Su sesión no es válida. Inicie sesión nuevamente.',
        detalles: [],
      };
    case 403:
      return {
        categoria: 'permiso',
        mensaje: primero ?? 'No tiene permisos para realizar esta acción.',
        detalles: [],
      };
    case 404:
      return {
        categoria: 'operacion',
        mensaje: primero ?? 'No se encontró la información solicitada.',
        detalles: [],
      };
    case 409:
    case 422:
      return {
        categoria: 'reglaNegocio',
        mensaje:
          primero ?? 'La operación no se pudo completar porque no cumple una regla del sistema.',
        detalles,
      };
    default:
      return {
        categoria: 'operacion',
        mensaje: primero ?? 'No se pudo completar la operación. Intente nuevamente.',
        detalles: [],
      };
  }
}
