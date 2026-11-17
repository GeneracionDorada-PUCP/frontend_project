import { describe, expect, it } from 'vitest';

import {
  OPCIONES_FILTRO_ADMINISTRATIVO,
  OPCIONES_FILTRO_APODERADO,
  OPCIONES_FILTRO_DOCENTE,
  OPCIONES_FILTRO_ESTUDIANTE,
  filtrarPorEstado,
  pastillaDeEstado,
} from '../estadoPersona';

describe('pastillaDeEstado', () => {
  it.each([
    ['ACTIVO', 'activo', 'Activo'],
    ['INACTIVO', 'inactivo', 'Inactivo'],
    ['PENDIENTE', 'pendiente', 'Pendiente'],
    ['BLOQUEADO', 'moroso', 'Bloqueado'],
  ] as const)(
    'CA-68: el estado %s de un docente se pinta «%s» con el rótulo «%s»',
    (estado, tono, etiqueta) => {
      expect(pastillaDeEstado(estado, 'docente')).toEqual({ estado: tono, etiqueta });
    },
  );

  it('CA-68: sin estado (sin cuenta, sin año activo o quien consulta no lo ve) no hay pastilla', () => {
    expect(pastillaDeEstado(null, 'apoderado')).toBeNull();
    expect(pastillaDeEstado(undefined, 'estudiante')).toBeNull();
  });

  it('CA-68: el estudiante inactivo explica que no tiene matrícula vigente en el año activo', () => {
    const pastilla = pastillaDeEstado('INACTIVO', 'estudiante');

    expect(pastilla?.etiqueta).toBe('Inactivo');
    expect(pastilla?.ayuda).toBe('No tiene matrícula vigente en el año escolar activo');
  });

  it('la ayuda es solo del estudiante inactivo', () => {
    expect(pastillaDeEstado('INACTIVO', 'docente')?.ayuda).toBeUndefined();
    expect(pastillaDeEstado('ACTIVO', 'estudiante')?.ayuda).toBeUndefined();
  });
});

describe('filtrarPorEstado', () => {
  const personas = [
    { id: 1, estado: 'ACTIVO' as const },
    { id: 2, estado: 'INACTIVO' as const },
    { id: 3, estado: 'PENDIENTE' as const },
    { id: 4, estado: 'BLOQUEADO' as const },
    { id: 5, estado: null },
    { id: 6 },
  ];

  it('«todos» no filtra, ni siquiera a quienes no tienen estado', () => {
    expect(filtrarPorEstado(personas, 'todos')).toHaveLength(6);
  });

  it.each([
    ['activos', [1]],
    ['inactivos', [2]],
    ['pendientes', [3]],
    ['bloqueados', [4]],
  ] as const)('CA-68: «%s» deja solo a quienes tienen ese estado', (filtro, ids) => {
    expect(filtrarPorEstado(personas, filtro).map((p) => p.id)).toEqual(ids);
  });
});

describe('opciones de filtro', () => {
  const valores = (opciones: { valor: string | number }[]): (string | number)[] =>
    opciones.map((o) => o.valor);

  it('CA-68: docentes y administrativos pueden filtrar por inactivos; los apoderados no', () => {
    expect(valores(OPCIONES_FILTRO_DOCENTE)).toEqual([
      'todos',
      'activos',
      'pendientes',
      'bloqueados',
      'inactivos',
    ]);
    expect(valores(OPCIONES_FILTRO_ADMINISTRATIVO)).toEqual(valores(OPCIONES_FILTRO_DOCENTE));
    expect(valores(OPCIONES_FILTRO_APODERADO)).toEqual([
      'todos',
      'activos',
      'pendientes',
      'bloqueados',
    ]);
  });

  it('CA-68: los estudiantes solo se filtran por activos e inactivos (no tienen cuenta)', () => {
    expect(valores(OPCIONES_FILTRO_ESTUDIANTE)).toEqual(['todos', 'activos', 'inactivos']);
  });
});
