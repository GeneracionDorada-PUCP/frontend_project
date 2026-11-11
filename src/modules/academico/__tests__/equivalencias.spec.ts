import { describe, expect, it } from 'vitest';

import type { NivelLogro } from '@/modules/academico/types/ConfiguracionEvaluacion';
import {
  type FilaEquivalencia,
  filasSugeridas,
  notaMinimaAprobatoria,
  validarFilas,
} from '@/modules/academico/utils/equivalencias';

const niveles: NivelLogro[] = [
  {
    id: 'ad',
    nombre: 'AD',
    valorOrdinal: 4,
    orden: 1,
    desde: 18,
    hasta: 20,
    condicion: 'APROBADO',
  },
  { id: 'a', nombre: 'A', valorOrdinal: 3, orden: 2, desde: 14, hasta: 17, condicion: 'APROBADO' },
  {
    id: 'b',
    nombre: 'B',
    valorOrdinal: 2,
    orden: 3,
    desde: 11,
    hasta: 13,
    condicion: 'APROBADO_REGULAR',
  },
  {
    id: 'c',
    nombre: 'C',
    valorOrdinal: 1,
    orden: 4,
    desde: 0,
    hasta: 10,
    condicion: 'DESAPROBADO',
  },
];

/** Devuelve la fila de un nivel para modificarla en las pruebas. */
function filaDe(filas: FilaEquivalencia[], nivel: string): FilaEquivalencia {
  const fila = filas.find((item) => item.nivel === nivel);
  if (fila === undefined) {
    throw new Error(`No existe la fila ${nivel}`);
  }
  return fila;
}

describe('equivalencias', () => {
  it('usa los significados pedagógicos oficiales aunque el catálogo no tenga descripción', () => {
    expect(filasSugeridas(niveles).map((fila) => fila.descripcion)).toEqual([
      'Evidencia un nivel superior al esperado respecto a las competencias.',
      'Evidencia el nivel esperado respecto a la competencia demostrando manejo satisfactorio.',
      'Está próximo o cerca al nivel esperado, requiere acompañamiento razonable.',
      'Muestra un progreso mínimo y necesita tiempo y acompañamiento permanente.',
    ]);
  });

  it('los valores sugeridos del MINEDU forman una tabla válida', () => {
    expect(validarFilas(filasSugeridas(niveles))).toEqual([]);
  });

  it('calcula la nota mínima aprobatoria (11)', () => {
    expect(notaMinimaAprobatoria(filasSugeridas(niveles))).toBe(11);
  });

  it('detecta un vacío', () => {
    const filas = filasSugeridas(niveles);
    filaDe(filas, 'A').minimo = '15';
    expect(validarFilas(filas)).toEqual(['Hay un vacío entre B y A: A debe empezar en 14.']);
  });

  it('detecta un solapamiento', () => {
    const filas = filasSugeridas(niveles);
    filaDe(filas, 'B').maximo = '14';
    expect(validarFilas(filas)).toEqual(['Los niveles B y A se solapan: A debe empezar en 15.']);
  });

  it('pide completar campos vacíos', () => {
    const filas = filasSugeridas(niveles);
    filaDe(filas, 'AD').maximo = '';
    expect(validarFilas(filas)).toEqual(['El nivel AD debe tener nota mínima y nota máxima.']);
  });

  it('rechaza valores decimales', () => {
    const filas = filasSugeridas(niveles);
    filaDe(filas, 'A').maximo = '17,5';
    expect(validarFilas(filas)).toEqual(['Las notas del nivel A deben ser números enteros.']);
  });
});
