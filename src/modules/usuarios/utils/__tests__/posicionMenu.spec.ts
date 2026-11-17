import { describe, expect, it } from 'vitest';

import { posicionarMenu } from '../posicionMenu';

const VENTANA = { ancho: 1000, alto: 700 };
const MENU = { ancho: 220, alto: 200 };

/** Rectángulo de un botón de 36 px de lado cuyo borde superior está en `top` y el izquierdo en `left`. */
function boton(top: number, left: number) {
  return { top, bottom: top + 36, left, right: left + 36 };
}

describe('posicionarMenu', () => {
  it('se abre hacia abajo, pegado al botón y alineado a su borde derecho, cuando cabe', () => {
    const posicion = posicionarMenu(boton(100, 800), MENU, VENTANA);

    expect(posicion).toEqual({ top: 140, left: 616, arriba: false });
  });

  it('se abre hacia arriba cuando abajo no cabe y arriba sí', () => {
    const posicion = posicionarMenu(boton(600, 800), MENU, VENTANA);

    expect(posicion).toEqual({ top: 396, left: 616, arriba: true });
  });

  it('con poco espacio a ambos lados elige el lado con más espacio y no se sale de la ventana', () => {
    const posicion = posicionarMenu(boton(330, 800), { ancho: 220, alto: 500 }, VENTANA);

    expect(posicion.arriba).toBe(false);
    expect(posicion.top).toBe(192);
  });

  it('un menú más alto que la ventana queda al borde superior', () => {
    const posicion = posicionarMenu(boton(300, 800), { ancho: 220, alto: 900 }, VENTANA);

    expect(posicion.top).toBe(8);
  });

  it('no se sale por la izquierda ni por la derecha', () => {
    expect(posicionarMenu(boton(100, 20), MENU, VENTANA).left).toBe(8);
    expect(posicionarMenu(boton(100, 990), MENU, VENTANA).left).toBe(772);
  });
});
