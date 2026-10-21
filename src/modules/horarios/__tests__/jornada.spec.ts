import { describe, expect, it } from 'vitest';

import {
  construirVistaPrevia,
  fechaEnLima,
  horasParaReceso,
  MAX_DURACION_HORA_MIN,
  MAX_DURACION_RECESO_MIN,
  MAX_HORAS_PEDAGOGICAS,
  motivoBloqueoDeAnio,
  PARAMETROS_INICIALES,
  validarJornada,
  type ParametrosJornada,
} from '@/modules/horarios/utils/jornada';

function jornada(parcial: Partial<ParametrosJornada> = {}): ParametrosJornada {
  return { ...PARAMETROS_INICIALES, ...parcial };
}

describe('construirVistaPrevia', () => {
  it('encadena las horas pedagógicas desde la hora de inicio', () => {
    const filas = construirVistaPrevia(jornada({ cantidadHoras: 3 }));

    expect(filas.map((f) => [f.orden, f.horaInicio, f.horaFin])).toEqual([
      [1, '08:00', '08:45'],
      [2, '08:45', '09:30'],
      [3, '09:30', '10:15'],
    ]);
  });

  it('intercala una fila de receso y la siguiente hora empieza al terminar el receso', () => {
    const filas = construirVistaPrevia(
      jornada({ cantidadHoras: 3, recesos: [{ despuesDeHora: 2, duracionMin: 30 }] }),
    );

    expect(filas.map((f) => [f.orden, f.horaInicio, f.horaFin, f.receso])).toEqual([
      [1, '08:00', '08:45', false],
      [2, '08:45', '09:30', false],
      [null, '09:30', '10:00', true],
      [3, '10:00', '10:45', false],
    ]);
    expect(filas[2]).toMatchObject({ tipo: 'Receso (30 min)', duracionMin: 30 });
  });

  it('recalcula todas las horas al cambiar la duración', () => {
    const filas = construirVistaPrevia(jornada({ cantidadHoras: 2, duracionHoraMin: 50 }));

    expect(filas.map((f) => f.horaFin)).toEqual(['08:50', '09:40']);
  });

  it('no depende del orden en que se agregaron los recesos', () => {
    const recesos = [
      { despuesDeHora: 3, duracionMin: 10 },
      { despuesDeHora: 1, duracionMin: 20 },
    ];

    const filas = construirVistaPrevia(jornada({ cantidadHoras: 4, recesos }));

    expect(filas.filter((f) => f.receso).map((f) => f.horaInicio)).toEqual(['08:45', '10:35']);
  });

  it('muestra como máximo el límite de horas aunque se escriba una cantidad mayor', () => {
    const filas = construirVistaPrevia(jornada({ cantidadHoras: 500, duracionHoraMin: 1 }));

    expect(filas).toHaveLength(MAX_HORAS_PEDAGOGICAS);
  });

  it('con una cantidad no numérica no muestra filas', () => {
    expect(construirVistaPrevia(jornada({ cantidadHoras: Number.NaN }))).toEqual([]);
  });
});

describe('horasParaReceso', () => {
  it('ofrece de la primera a la penúltima hora', () => {
    expect(horasParaReceso(4)).toEqual([1, 2, 3]);
  });

  it('con una sola hora no hay dónde poner un receso', () => {
    expect(horasParaReceso(1)).toEqual([]);
  });

  it('con una cantidad inválida devuelve una lista vacía', () => {
    expect(horasParaReceso(0)).toEqual([]);
    expect(horasParaReceso(Number.NaN)).toEqual([]);
  });

  it('no crece más allá del límite de horas', () => {
    expect(horasParaReceso(99999999)).toHaveLength(MAX_HORAS_PEDAGOGICAS - 1);
  });
});

describe('validarJornada', () => {
  it('acepta los valores iniciales', () => {
    expect(validarJornada(PARAMETROS_INICIALES)).toBe('');
  });

  it('exige la hora de inicio', () => {
    expect(validarJornada(jornada({ horaInicio: '' }))).toBe('La hora de inicio es obligatoria.');
  });

  it('rechaza una duración en cero, negativa o con decimales', () => {
    const mensaje = 'La duración de la hora pedagógica debe ser mayor que 0 minutos.';

    expect(validarJornada(jornada({ duracionHoraMin: 0 }))).toBe(mensaje);
    expect(validarJornada(jornada({ duracionHoraMin: -5 }))).toBe(mensaje);
    expect(validarJornada(jornada({ duracionHoraMin: 45.5 }))).toBe(mensaje);
  });

  it('rechaza una duración mayor que el máximo', () => {
    expect(validarJornada(jornada({ duracionHoraMin: MAX_DURACION_HORA_MIN + 1 }))).toBe(
      `La duración de la hora pedagógica no puede superar los ${MAX_DURACION_HORA_MIN} minutos.`,
    );
  });

  it('acepta la duración máxima si la jornada cabe en el día', () => {
    expect(
      validarJornada(jornada({ duracionHoraMin: MAX_DURACION_HORA_MIN, cantidadHoras: 5 })),
    ).toBe('');
  });

  it('rechaza una cantidad de horas en cero o con decimales', () => {
    const mensaje = 'La cantidad de horas pedagógicas debe ser mayor que 0.';

    expect(validarJornada(jornada({ cantidadHoras: 0 }))).toBe(mensaje);
    expect(validarJornada(jornada({ cantidadHoras: 2.5 }))).toBe(mensaje);
  });

  it('rechaza una cantidad de horas mayor que el máximo', () => {
    expect(validarJornada(jornada({ cantidadHoras: MAX_HORAS_PEDAGOGICAS + 1 }))).toBe(
      `La cantidad de horas pedagógicas no puede superar ${MAX_HORAS_PEDAGOGICAS}.`,
    );
  });

  it('rechaza un receso fuera del rango de horas', () => {
    const recesos = [{ despuesDeHora: 8, duracionMin: 15 }];

    expect(validarJornada(jornada({ cantidadHoras: 8, recesos }))).toBe(
      'El receso debe ir después de una hora pedagógica entre 1 y 7.',
    );
    expect(validarJornada(jornada({ recesos: [{ despuesDeHora: 0, duracionMin: 15 }] }))).toContain(
      'entre 1 y 7',
    );
  });

  it('rechaza dos recesos después de la misma hora', () => {
    const recesos = [
      { despuesDeHora: 2, duracionMin: 10 },
      { despuesDeHora: 2, duracionMin: 15 },
    ];

    expect(validarJornada(jornada({ recesos }))).toBe(
      'Ya existe un receso después de la hora pedagógica 2.',
    );
  });

  it('rechaza un receso con duración en cero', () => {
    expect(validarJornada(jornada({ recesos: [{ despuesDeHora: 2, duracionMin: 0 }] }))).toBe(
      'La duración de cada receso debe ser mayor que 0 minutos.',
    );
  });

  it('rechaza un receso más largo que el máximo', () => {
    const recesos = [{ despuesDeHora: 2, duracionMin: MAX_DURACION_RECESO_MIN + 1 }];

    expect(validarJornada(jornada({ recesos }))).toBe(
      `La duración de cada receso no puede superar los ${MAX_DURACION_RECESO_MIN} minutos.`,
    );
  });

  it('rechaza una jornada que termina después de las 23:59', () => {
    expect(validarJornada(jornada({ horaInicio: '22:00', cantidadHoras: 8 }))).toBe(
      'La jornada no puede terminar después de las 23:59.',
    );
  });

  it('acepta una jornada que termina justo a las 23:59', () => {
    expect(
      validarJornada(jornada({ horaInicio: '23:14', duracionHoraMin: 45, cantidadHoras: 1 })),
    ).toBe('');
  });
});

describe('fechaEnLima', () => {
  it('devuelve el día de Lima aunque en UTC ya sea el siguiente', () => {
    expect(fechaEnLima(new Date('2026-10-21T03:00:00Z'))).toBe('2026-10-20');
  });
});

describe('motivoBloqueoDeAnio', () => {
  it('un año cerrado no se puede modificar', () => {
    expect(
      motivoBloqueoDeAnio({ activo: 'CERRADO', fechaInicio: '2027-03-15' }, '2026-10-20'),
    ).toBe('ANIO_CERRADO');
  });

  it('desde el día de inicio de clases no se puede modificar', () => {
    expect(
      motivoBloqueoDeAnio({ activo: 'POR_ABRIR', fechaInicio: '2026-03-16' }, '2026-03-16'),
    ).toBe('CLASES_INICIADAS');
  });

  it('acepta la fecha con hora, tal como llega del servidor', () => {
    expect(
      motivoBloqueoDeAnio(
        { activo: 'ACTIVO', fechaInicio: '2026-03-16T00:00:00.000Z' },
        '2026-10-20',
      ),
    ).toBe('CLASES_INICIADAS');
  });

  it('antes del inicio de clases se puede modificar', () => {
    expect(
      motivoBloqueoDeAnio({ activo: 'POR_ABRIR', fechaInicio: '2027-03-15' }, '2026-10-20'),
    ).toBeNull();
  });

  it('sin fecha de inicio no se bloquea', () => {
    expect(
      motivoBloqueoDeAnio({ activo: 'POR_ABRIR', fechaInicio: undefined }, '2026-10-20'),
    ).toBeNull();
  });
});
