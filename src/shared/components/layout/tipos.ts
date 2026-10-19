import type { RouteLocationRaw } from 'vue-router';

/** Un tramo de la miga de pan. Sin destino, se muestra como texto. */
export interface MigaPan {
  etiqueta: string;
  destino?: RouteLocationRaw;
}
