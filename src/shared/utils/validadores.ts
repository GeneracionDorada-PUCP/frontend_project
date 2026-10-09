/**
 * Regla de validación de un campo de texto: devuelve el mensaje de error o `undefined` si el valor
 * es válido. Los mensajes indican qué está mal y cómo corregirlo (Estándar GUI 6.3).
 */
export type Regla = (valor: string) => string | undefined;

const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PATRON_DNI = /^\d{8}$/;
const PATRON_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Falla si el valor está vacío o solo tiene espacios. */
export function obligatorio(mensaje = 'Este campo es obligatorio.'): Regla {
  return (valor) => (valor.trim().length === 0 ? mensaje : undefined);
}

/** Valida el formato de un correo. Un campo vacío se considera válido: usar `obligatorio` aparte. */
export function correo(
  mensaje = 'Ingrese un correo válido, por ejemplo nombre@dominio.com.',
): Regla {
  return (valor) => (valor === '' || PATRON_CORREO.test(valor) ? undefined : mensaje);
}

/** Valida un DNI de 8 dígitos. Un campo vacío se considera válido: usar `obligatorio` aparte. */
export function dni(mensaje = 'El DNI debe tener 8 dígitos numéricos.'): Regla {
  return (valor) => (valor === '' || PATRON_DNI.test(valor) ? undefined : mensaje);
}

export function longitudMinima(minimo: number, mensaje?: string): Regla {
  return (valor) =>
    valor === '' || valor.length >= minimo
      ? undefined
      : (mensaje ?? `Ingrese al menos ${minimo} caracteres.`);
}

export function longitudMaxima(maximo: number, mensaje?: string): Regla {
  return (valor) =>
    valor.length <= maximo ? undefined : (mensaje ?? `Ingrese como máximo ${maximo} caracteres.`);
}

/** Valida una hora con formato `HH:mm` de 24 horas. Un campo vacío se considera válido. */
export function hora(mensaje = 'Ingrese una hora válida con el formato HH:mm.'): Regla {
  return (valor) => (valor === '' || PATRON_HORA.test(valor) ? undefined : mensaje);
}

/**
 * Comprueba que la hora de fin sea posterior a la de inicio. Si falta alguna o no tiene el formato
 * `HH:mm`, no se pronuncia: eso lo validan `obligatorio` y `hora`.
 */
export function rangoHora(
  inicio: string,
  fin: string,
  mensaje = 'La hora de fin debe ser posterior a la hora de inicio.',
): string | undefined {
  if (!PATRON_HORA.test(inicio) || !PATRON_HORA.test(fin)) {
    return undefined;
  }
  return fin > inicio ? undefined : mensaje;
}

/** Aplica las reglas en orden y devuelve el primer error, o `undefined` si todas se cumplen. */
export function validar(valor: string, ...reglas: Regla[]): string | undefined {
  for (const regla of reglas) {
    const error = regla(valor);
    if (error !== undefined) {
      return error;
    }
  }
  return undefined;
}
