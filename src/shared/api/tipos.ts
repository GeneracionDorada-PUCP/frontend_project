/**
 * Forma por defecto de un error de NestJS (`statusCode`, `message` y `error`). Aún no hay un
 * formato de errores propio de la API; si se define uno, este tipo debe ajustarse a él.
 */
export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
}
