import axios from 'axios';

import type { ApiError } from '@/shared/api/tipos';

/**
 * Valida de manera segura si un valor desconocido es un objeto estructurado.
 * Se evita el uso de `any` para respetar la rigurosidad del sistema de tipos
 * y permitir inspeccionar propiedades en tiempo de ejecucion sin excepciones.
 */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

/**
 * Extrae el mensaje de error del cuerpo devuelto por la API si coincide con `ApiError`.
 * Cuando el backend retorna un listado de validaciones (por ejemplo, validaciones de DTO
 * en NestJS), se prioriza el primer mensaje para mantener la interfaz clara sin saturar
 * al usuario con una lista extensa en una sola notificacion.
 */
function extraerMensajeRespuesta(datos: unknown): string {
  if (esObjeto(datos) && 'message' in datos) {
    const cuerpo = datos as Partial<ApiError>;

    if (typeof cuerpo.message === 'string') {
      return cuerpo.message.length > 0 ? cuerpo.message : 'Ha ocurrido un error inesperado.';
    }

    if (Array.isArray(cuerpo.message) && cuerpo.message.length > 0) {
      const primerMensaje = cuerpo.message[0];
      if (typeof primerMensaje === 'string' && primerMensaje.length > 0) {
        return primerMensaje;
      }
    }
  }

  // Si la respuesta carece de `message` comprensible o viene en formato desconocido,
  // se devuelve un texto neutro para no exponer codigos de estado o datos tecnicos.
  return 'Ha ocurrido un error inesperado.';
}

/**
 * Convierte un error capturado en una llamada HTTP en un mensaje comprensible en espanol.
 *
 * El orden de comprobacion es critico: se evalua primero el timeout por codigo de Axios
 * porque una peticion cancelada por tiempo tambien conserva `request` y no debe confundirse
 * con un problema general de conectividad. Posteriormente se examina si el servidor respondio
 * con error y, de no existir respuesta habiendose emitido la peticion, se concluye falta de red.
 *
 * @param error - Excepcion o valor devuelto en el rechazo de la promesa HTTP.
 * @returns Mensaje redactado en lenguaje de usuario, listo para notificaciones o alertas.
 */
function resolverMensajeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    // Si la peticion supero el limite de espera configurado (TIEMPO_ESPERA_MS),
    // Axios emite ECONNABORTED. Se notifica lentitud para que reintente la accion.
    if (error.code === 'ECONNABORTED') {
      return 'La operación tardó demasiado. Intenta nuevamente.';
    }

    // El servidor recibio la solicitud y respondio con codigo de error (4xx o 5xx).
    // Se extrae la explicacion funcional generada por el backend si esta disponible.
    if (error.response) {
      return extraerMensajeRespuesta(error.response.data);
    }

    // La peticion salio del cliente pero no hubo respuesta (servidor caido, sin internet o CORS).
    if (Boolean(error.request) && !error.response) {
      return 'No se pudo conectar con el servidor. Verifica tu conexión.';
    }
  }

  // Ante cualquier fallo no contemplado o error interno de JavaScript, se resguarda la seguridad
  // del sistema evitando mostrar trazas de depuracion al usuario final.
  return 'Ha ocurrido un error inesperado.';
}

/**
 * Composable que suministra la funcion de traduccion de errores de red y de API
 * a mensajes en espanol aptos para la interfaz de usuario.
 *
 * @returns Objeto con el metodo `mensajeError` para transformar cualquier error en un texto claro.
 *
 * @example
 * ```ts
 * const { mensajeError } = useErrorApi();
 *
 * try {
 *   await moduloServicio.guardar();
 * } catch (error: unknown) {
 *   mostrarAlerta(mensajeError(error));
 * }
 * ```
 */
export function useErrorApi(): {
  mensajeError: (error: unknown) => string;
} {
  return {
    mensajeError: resolverMensajeError,
  };
}
