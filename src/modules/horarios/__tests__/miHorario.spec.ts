import { describe, expect, it } from 'vitest';

import {
  aFilasGrilla,
  detalleDeClase,
  fechaLarga,
  nombreDeCurso,
  nombreDeSeccion,
} from '../utils/miHorario';
import { vistaMiHorarioDePrueba } from './miHorarioDePrueba';

describe('aFilasGrilla', () => {
  const vista = vistaMiHorarioDePrueba();
  const filas = aFilasGrilla(vista.matriz!);

  it('conserva las franjas y los recesos en su orden', () => {
    expect(filas.map((fila) => fila.tipo)).toEqual([
      'FRANJA',
      'FRANJA',
      'FRANJA',
      'RECESO',
      'FRANJA',
    ]);
    expect(filas[3]).toEqual({
      tipo: 'RECESO',
      despuesDeHora: 3,
      horaInicio: '10:15',
      horaFin: '10:45',
      duracionMin: 30,
    });
  });

  it('pasa el inicio de cada clase con su alto y la sección en el lugar del docente', () => {
    const primera = filas[0];

    expect(primera?.tipo === 'FRANJA' && primera.celdas.LUNES).toEqual({
      tipo: 'INICIO',
      componenteId: 'c1',
      docenteId: 's1',
      alto: 2,
    });
  });

  it('pasa las continuaciones y las celdas vacías', () => {
    const segunda = filas[1];

    expect(segunda?.tipo === 'FRANJA' && segunda.celdas.LUNES).toEqual({
      tipo: 'CONTINUACION',
      componenteId: 'c1',
      docenteId: 's1',
    });
    expect(segunda?.tipo === 'FRANJA' && segunda.celdas.MARTES).toEqual({ tipo: 'VACIA' });
  });
});

describe('nombreDeSeccion', () => {
  const vista = vistaMiHorarioDePrueba();

  it('une el grado y el nombre de la sección', () => {
    expect(nombreDeSeccion(vista, 's2')).toBe('3.° de secundaria · B');
  });

  it('devuelve un texto neutro si la sección no existe', () => {
    expect(nombreDeSeccion(vista, 'desconocida')).toBe('Sección sin nombre');
  });
});

describe('nombreDeCurso', () => {
  const vista = vistaMiHorarioDePrueba();

  it('devuelve el nombre del curso', () => {
    expect(nombreDeCurso(vista, 'c2')).toBe('Álgebra');
  });

  it('devuelve un texto neutro si el curso no existe', () => {
    expect(nombreDeCurso(vista, 'desconocido')).toBe('Curso sin nombre');
  });
});

describe('detalleDeClase', () => {
  const vista = vistaMiHorarioDePrueba();

  it('devuelve curso, sección, día y las franjas de una clase de dos horas', () => {
    const detalle = detalleDeClase(vista, { dia: 'LUNES', indiceFranja: 0 });

    expect(detalle).toMatchObject({
      curso: 'Matemática',
      seccion: '3.° de secundaria · A',
      dia: 'LUNES',
    });
    expect(detalle?.franjas.map((f) => f.id)).toEqual(['f1', 'f2']);
  });

  it('una clase que cruza el receso trae sus dos franjas, la de antes y la de después', () => {
    const detalle = detalleDeClase(vista, { dia: 'MARTES', indiceFranja: 2 });

    expect(detalle).toMatchObject({ curso: 'Álgebra', seccion: '3.° de secundaria · B' });
    expect(detalle?.franjas.map((f) => f.id)).toEqual(['f3', 'f4']);
  });

  it('devuelve null si en esa franja no empieza ninguna clase', () => {
    expect(detalleDeClase(vista, { dia: 'LUNES', indiceFranja: 1 })).toBeNull();
    expect(detalleDeClase(vista, { dia: 'VIERNES', indiceFranja: 0 })).toBeNull();
  });

  it('devuelve null si no hay matriz', () => {
    expect(
      detalleDeClase(vistaMiHorarioDePrueba({ matriz: null }), { dia: 'LUNES', indiceFranja: 0 }),
    ).toBeNull();
  });
});

describe('fechaLarga', () => {
  it('escribe la fecha en español con el mes completo', () => {
    expect(fechaLarga('2026-11-12T15:00:00.000Z')).toBe('12 de noviembre de 2026');
  });

  it('usa la hora de Lima: las 22:00 del 12 en Lima siguen siendo el día 12', () => {
    expect(fechaLarga('2026-11-13T03:00:00.000Z')).toBe('12 de noviembre de 2026');
  });
});

describe('aula de la clase del docente', () => {
  const AULA = { id: 'base', nombre: 'Aula 101', origen: 'AULA_BASE' as const };

  function conAula() {
    const vista = vistaMiHorarioDePrueba();
    const filas = (vista.matriz?.filas ?? []).map((fila) =>
      fila.tipo === 'FRANJA' && fila.celdas.LUNES.tipo !== 'VACIA'
        ? { ...fila, celdas: { ...fila.celdas, LUNES: { ...fila.celdas.LUNES, espacio: AULA } } }
        : fila,
    );
    return { ...vista, matriz: { filas } };
  }

  it('la grilla recibe el aula de cada celda con clase', () => {
    const filas = aFilasGrilla(conAula().matriz);
    const primera = filas.find((fila) => fila.tipo === 'FRANJA');

    expect(primera?.tipo === 'FRANJA' ? primera.celdas.LUNES : null).toMatchObject({
      espacio: AULA,
    });
  });

  it('el detalle de la clase trae el aula y de dónde viene', () => {
    const detalle = detalleDeClase(conAula(), { dia: 'LUNES', indiceFranja: 0 });

    expect(detalle?.aula).toEqual({ nombre: 'Aula 101', origen: 'AULA_BASE' });
  });

  it('una clase sin aula deja el aula en null', () => {
    const detalle = detalleDeClase(vistaMiHorarioDePrueba(), { dia: 'LUNES', indiceFranja: 0 });

    expect(detalle?.aula).toBeNull();
  });
});
