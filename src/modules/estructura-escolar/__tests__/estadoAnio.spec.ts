import { describe, expect, it } from 'vitest';

import type { AnioEscolar } from '../types/EstructuraEscolar';
import { insigniaDeAnio, opcionesDeAnios, ROTULO_ESTADO_ANIO } from '../utils/estadoAnio';

function anio(datos: Partial<AnioEscolar>): AnioEscolar {
  return {
    id: 'a',
    anio: 2026,
    activo: 'ACTIVO',
    fechaInicio: '2026-03-16T00:00:00.000Z',
    ...datos,
  };
}

describe('ROTULO_ESTADO_ANIO', () => {
  it('rotula los tres estados de un año escolar como los llama la base de datos', () => {
    expect(ROTULO_ESTADO_ANIO).toEqual({
      ACTIVO: 'Activo',
      POR_ABRIR: 'Por abrir',
      CERRADO: 'Cerrado',
    });
  });
});

describe('insigniaDeAnio', () => {
  it('el año activo va en verde, el que está por abrir en naranja y el cerrado en gris', () => {
    expect(insigniaDeAnio('ACTIVO')).toEqual({ estado: 'activo', etiqueta: 'Activo' });
    expect(insigniaDeAnio('POR_ABRIR')).toEqual({ estado: 'pendiente', etiqueta: 'Por abrir' });
    expect(insigniaDeAnio('CERRADO')).toEqual({ estado: 'inactivo', etiqueta: 'Cerrado' });
  });
});

describe('opcionesDeAnios', () => {
  it('arma una opción por año con el año como texto y su estado como insignia', () => {
    const opciones = opcionesDeAnios([
      anio({ id: 'a27', anio: 2027, activo: 'POR_ABRIR' }),
      anio({ id: 'a26', anio: 2026, activo: 'ACTIVO' }),
    ]);

    expect(opciones).toEqual([
      { valor: 'a27', etiqueta: '2027', insignia: { estado: 'pendiente', etiqueta: 'Por abrir' } },
      { valor: 'a26', etiqueta: '2026', insignia: { estado: 'activo', etiqueta: 'Activo' } },
    ]);
  });
});
