import { describe, expect, it } from 'vitest';

import type {
  CeldaMatriz,
  CeldasPorDia,
  DiaSemana,
  FilaMatriz,
  Franja,
} from '@/modules/horarios/types/Horario';
import {
  construirGrilla,
  describirRango,
  duracionMinutos,
  franjasDeClase,
  franjasDelDia,
  franjasLibresDesde,
  listarFranjas,
} from '@/modules/horarios/utils/grilla';

const VACIA: CeldaMatriz = { tipo: 'VACIA' };

function franja(orden: number, horaInicio: string, horaFin: string): Franja {
  return { id: `f${orden}`, orden, horaInicio, horaFin };
}

function fila(f: Franja, porDia: Partial<Record<DiaSemana, CeldaMatriz>> = {}): FilaMatriz {
  const celdas: CeldasPorDia = {
    LUNES: VACIA,
    MARTES: VACIA,
    MIERCOLES: VACIA,
    JUEVES: VACIA,
    VIERNES: VACIA,
    ...porDia,
  };
  return { tipo: 'FRANJA', franja: f, celdas };
}

const receso: FilaMatriz = {
  tipo: 'RECESO',
  despuesDeHora: 2,
  horaInicio: '09:30',
  horaFin: '09:50',
  duracionMin: 20,
};

const clase = (alto: number): CeldaMatriz => ({
  tipo: 'INICIO',
  componenteId: 'mate',
  docenteId: 'doc',
  alto,
});
const continuacion: CeldaMatriz = { tipo: 'CONTINUACION', componenteId: 'mate', docenteId: 'doc' };

// Tres horas con un receso entre la segunda y la tercera. El lunes hay una clase de 2 horas.
const filas: FilaMatriz[] = [
  fila(franja(1, '08:00', '08:45'), { LUNES: clase(2) }),
  fila(franja(2, '08:45', '09:30'), { LUNES: continuacion }),
  receso,
  fila(franja(3, '09:50', '10:35')),
];

describe('listarFranjas', () => {
  it('devuelve las franjas en orden y omite los recesos', () => {
    expect(listarFranjas(filas).map((f) => f.id)).toEqual(['f1', 'f2', 'f3']);
  });
});

describe('construirGrilla', () => {
  const grilla = construirGrilla(filas);

  it('ubica las horas y el receso en su fila, bajo el encabezado de los días', () => {
    expect(grilla.etiquetas.map((e) => e.fila)).toEqual([2, 3, 5]);
    expect(grilla.recesos).toEqual([{ fila: 4, horaInicio: '09:30', horaFin: '09:50' }]);
  });

  it('dibuja una celda por franja y día, salvo las continuaciones', () => {
    // 3 franjas x 5 días = 15 celdas, menos la continuación del lunes.
    expect(grilla.celdas).toHaveLength(14);
    expect(grilla.celdas.some((c) => c.celda.tipo === ('CONTINUACION' as string))).toBe(false);
  });

  it('una clase de dos horas ocupa dos filas', () => {
    const lunes = grilla.celdas.find((c) => c.dia === 'LUNES' && c.celda.tipo === 'INICIO');

    expect(lunes).toMatchObject({ columna: 2, filaInicio: 2, filaFin: 4, indiceFranja: 0 });
  });

  it('una clase que cruza un receso se parte en dos celdas y deja libre la fila del receso', () => {
    const conCruce = construirGrilla([
      fila(franja(1, '08:00', '08:45'), { MARTES: clase(1) }),
      fila(franja(2, '08:45', '09:30'), { MARTES: clase(2) }),
      receso,
      fila(franja(3, '09:50', '10:35'), { MARTES: continuacion }),
    ]);

    const partes = conCruce.celdas.filter((c) => c.dia === 'MARTES' && c.indiceFranja === 1);

    // Antes del receso: fila 3. Después del receso (fila 4): fila 5. La fila 4 queda sin cubrir.
    expect(partes.map((c) => [c.filaInicio, c.filaFin, c.parte, c.partes])).toEqual([
      [3, 4, 1, 2],
      [5, 6, 2, 2],
    ]);
    expect(conCruce.recesos[0]?.fila).toBe(4);
  });

  it('una clase que no cruza ningún receso es una sola celda', () => {
    const lunes = grilla.celdas.find((c) => c.dia === 'LUNES' && c.celda.tipo === 'INICIO');

    expect(lunes).toMatchObject({ parte: 1, partes: 1 });
  });

  it('una clase de varias horas con receso en medio reparte las horas entre sus partes', () => {
    const larga = construirGrilla([
      fila(franja(1, '08:00', '08:45'), { JUEVES: clase(4) }),
      fila(franja(2, '08:45', '09:30'), { JUEVES: continuacion }),
      receso,
      fila(franja(3, '09:50', '10:35'), { JUEVES: continuacion }),
      fila(franja(4, '10:35', '11:20'), { JUEVES: continuacion }),
    ]);

    const partes = larga.celdas.filter((c) => c.dia === 'JUEVES');

    expect(partes.map((c) => [c.filaInicio, c.filaFin])).toEqual([
      [2, 4],
      [5, 7],
    ]);
  });

  it('todas las partes de una clase conservan la franja donde empieza', () => {
    const conCruce = construirGrilla([
      fila(franja(1, '08:00', '08:45')),
      fila(franja(2, '08:45', '09:30'), { MARTES: clase(2) }),
      receso,
      fila(franja(3, '09:50', '10:35'), { MARTES: continuacion }),
    ]);

    const partes = conCruce.celdas.filter((c) => c.dia === 'MARTES' && c.celda.tipo === 'INICIO');

    expect(partes.map((c) => c.indiceFranja)).toEqual([1, 1]);
  });

  it('numera las columnas de los días a partir de la segunda', () => {
    const primeraFila = grilla.celdas.filter((c) => c.filaInicio === 2).map((c) => c.columna);

    expect(primeraFila).toEqual([2, 3, 4, 5, 6]);
  });

  it('numera las franjas de cada día sin contar los recesos', () => {
    const jueves = grilla.celdas.filter((c) => c.dia === 'JUEVES').map((c) => c.indiceFranja);

    expect(jueves).toEqual([0, 1, 2]);
  });
});

describe('franjasDelDia y franjasLibresDesde', () => {
  it('lista lo que hay en cada franja de un día', () => {
    const lunes = franjasDelDia(filas, 'LUNES');

    expect(lunes.map((e) => e.celda.tipo)).toEqual(['INICIO', 'CONTINUACION', 'VACIA']);
  });

  it('cuenta las franjas libres seguidas desde una celda', () => {
    const martes = franjasDelDia(filas, 'MARTES');

    expect(franjasLibresDesde(martes, 0)).toBe(3);
    expect(franjasLibresDesde(martes, 2)).toBe(1);
  });

  it('se detiene en la siguiente clase', () => {
    const lunes = franjasDelDia(filas, 'LUNES');

    expect(franjasLibresDesde(lunes, 2)).toBe(1);
    expect(franjasLibresDesde(lunes, 0)).toBe(0);
  });

  it('el receso no corta las franjas libres', () => {
    expect(franjasLibresDesde(franjasDelDia(filas, 'VIERNES'), 1)).toBe(2);
  });
});

describe('franjasDeClase y describirRango', () => {
  it('toma las franjas consecutivas que ocupa una clase', () => {
    const martes = franjasDelDia(filas, 'MARTES');

    expect(franjasDeClase(martes, 1, 2).map((f) => f.id)).toEqual(['f2', 'f3']);
  });

  it('describe el rango desde el inicio de la primera hasta el fin de la última', () => {
    expect(describirRango([franja(1, '08:00', '08:45'), franja(2, '08:45', '09:30')])).toBe(
      '08:00 – 09:30',
    );
  });

  it('devuelve un texto vacío si no hay franjas', () => {
    expect(describirRango([])).toBe('');
  });
});

describe('duracionMinutos', () => {
  it('suma los minutos de cada franja', () => {
    expect(duracionMinutos([franja(1, '08:00', '08:45'), franja(2, '08:45', '09:30')])).toBe(90);
  });

  it('no cuenta el receso que quede entre dos franjas', () => {
    expect(duracionMinutos([franja(2, '08:45', '09:30'), franja(3, '09:50', '10:35')])).toBe(90);
  });

  it('una lista vacía dura cero minutos', () => {
    expect(duracionMinutos([])).toBe(0);
  });
});
