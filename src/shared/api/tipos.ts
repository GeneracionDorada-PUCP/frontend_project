/**
 * Forma de un error de la API: la de NestJS (`statusCode`, `message` y `error`) más los campos
 * `codigo` y `detalle` que el filtro global agrega en los errores de regla de negocio.
 */
export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
  /** Código estable del error de negocio (por ejemplo `CRUCE`), para decidir qué mostrar. */
  codigo?: string;
  /** Datos del conflicto; su forma depende del código. */
  detalle?: unknown;
}
