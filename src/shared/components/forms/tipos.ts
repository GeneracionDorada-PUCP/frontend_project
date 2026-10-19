import type { EstadoBadge } from '../data/estados';

/** Estado que acompaña a una opción como pastilla, a la derecha de su texto. */
export interface InsigniaOpcion {
  estado: EstadoBadge;
  /** Reemplaza el texto por defecto del estado. */
  etiqueta?: string;
}

/** Opción de una lista desplegable. */
export interface OpcionSelect {
  valor: string | number;
  etiqueta: string;
  deshabilitado?: boolean;
  /** Pastilla de estado que se muestra junto a la opción en la lista, no en el control cerrado. */
  insignia?: InsigniaOpcion;
}

/** Valor elegido en una lista desplegable; `null` cuando no hay nada seleccionado. */
export type ValorSelect = string | number | null;
