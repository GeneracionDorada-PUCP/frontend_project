/** Opción de una lista desplegable. */
export interface OpcionSelect {
  valor: string | number;
  etiqueta: string;
  deshabilitado?: boolean;
}

/** Valor elegido en una lista desplegable; `null` cuando no hay nada seleccionado. */
export type ValorSelect = string | number | null;
