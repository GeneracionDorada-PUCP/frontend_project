/** Rectángulo en coordenadas de la ventana, como lo entrega `getBoundingClientRect`. */
interface Rectangulo {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface Tamano {
  ancho: number;
  alto: number;
}

export interface PosicionMenu {
  top: number;
  left: number;
  /** El menú se abre por encima del botón en vez de por debajo. */
  arriba: boolean;
}

/**
 * Dónde dibujar un menú desplegable respecto de su botón, en coordenadas de la ventana. Se abre hacia abajo
 * y alineado al borde derecho del botón; si abajo no cabe y arriba hay más espacio, se abre hacia arriba.
 * Nunca se sale de la ventana: sin lugar suficiente en ningún lado, queda pegado al borde con más espacio.
 *
 * @param separacion espacio entre el botón y el menú
 * @param margen distancia mínima al borde de la ventana
 */
export function posicionarMenu(
  boton: Rectangulo,
  menu: Tamano,
  ventana: Tamano,
  separacion = 4,
  margen = 8,
): PosicionMenu {
  const espacioAbajo = ventana.alto - boton.bottom - margen;
  const espacioArriba = boton.top - margen;
  const arriba = menu.alto + separacion > espacioAbajo && espacioArriba > espacioAbajo;

  const top = arriba ? boton.top - separacion - menu.alto : boton.bottom + separacion;
  const left = boton.right - menu.ancho;
  return {
    top: Math.max(margen, Math.min(top, ventana.alto - menu.alto - margen)),
    left: Math.max(margen, Math.min(left, ventana.ancho - menu.ancho - margen)),
    arriba,
  };
}
