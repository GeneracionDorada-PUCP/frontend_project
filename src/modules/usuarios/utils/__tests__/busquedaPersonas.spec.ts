import { describe, expect, it } from 'vitest';

import { filtrarPorTexto, paginar } from '../busquedaPersonas';

const PERSONAS = [
  { nombre: 'Ana Quispe', dni: '11111111', correo: 'ana@colegio.edu.pe' },
  { nombre: 'Luis Rojas', dni: '22222222', correo: null },
  { nombre: 'Rosa Mendoza', dni: '33333333', correo: undefined },
];
const campos = (p: (typeof PERSONAS)[number]) => [p.nombre, p.dni, p.correo];

describe('filtrarPorTexto', () => {
  it('sin texto, o solo con espacios, no filtra', () => {
    expect(filtrarPorTexto(PERSONAS, '', campos)).toHaveLength(3);
    expect(filtrarPorTexto(PERSONAS, '   ', campos)).toHaveLength(3);
  });

  it('busca en cualquier campo sin distinguir mayúsculas ni espacios de los bordes', () => {
    expect(filtrarPorTexto(PERSONAS, ' QUISPE ', campos).map((p) => p.dni)).toEqual(['11111111']);
    expect(filtrarPorTexto(PERSONAS, '2222', campos).map((p) => p.nombre)).toEqual(['Luis Rojas']);
    expect(filtrarPorTexto(PERSONAS, 'colegio.edu', campos).map((p) => p.nombre)).toEqual([
      'Ana Quispe',
    ]);
  });

  it('los campos nulos o ausentes no rompen la búsqueda', () => {
    expect(filtrarPorTexto(PERSONAS, 'mendoza', campos)).toHaveLength(1);
  });

  it('sin coincidencias devuelve una lista vacía', () => {
    expect(filtrarPorTexto(PERSONAS, 'zzz', campos)).toEqual([]);
  });
});

describe('paginar', () => {
  const NUMEROS = Array.from({ length: 23 }, (_, i) => i + 1);

  it('devuelve los elementos de la página pedida', () => {
    expect(paginar(NUMEROS, 1, 10)).toEqual(NUMEROS.slice(0, 10));
    expect(paginar(NUMEROS, 3, 10)).toEqual([21, 22, 23]);
  });

  it('una página fuera de rango devuelve una lista vacía', () => {
    expect(paginar(NUMEROS, 4, 10)).toEqual([]);
  });
});
