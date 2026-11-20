import type { Component } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

/** Un tramo de la miga de pan. Sin destino, se muestra como texto. */
export interface MigaPan {
  etiqueta: string;
  destino?: RouteLocationRaw;
}

/**
 * Una pestaña de `BasePestanas`. Con `to` es un enlace a otra pantalla (modo ruta); sin él cambia lo que se
 * muestra en la misma pantalla (modo contenido).
 */
export interface Pestana {
  valor: string;
  etiqueta: string;
  icono?: Component;
  /** Destino de la pantalla a la que lleva; en una misma barra, todas o ninguna lo llevan. */
  to?: RouteLocationRaw;
  /** Texto corto junto a la etiqueta, por ejemplo la cantidad de elementos. */
  insignia?: string | number;
  deshabilitada?: boolean;
}
