import { describe, expect, it } from 'vitest';

import {
  BADGE_ESTADO_POR_CUENTA,
  estadoPorCuenta,
  ETIQUETA_ESTADO_POR_CUENTA,
  filtrarPorEstadoDeCuenta,
  pastillaPorCuenta,
} from '../estadoPorCuenta';

describe('estadoPorCuenta', () => {
  it('CA-68: cada estado de la cuenta tiene su estado en la tabla', () => {
    expect(estadoPorCuenta('ACTIVA')).toBe('activo');
    expect(estadoPorCuenta('PENDIENTE')).toBe('pendiente');
    expect(estadoPorCuenta('BLOQUEADA')).toBe('bloqueado');
    expect(estadoPorCuenta('INACTIVA')).toBe('inactivo');
  });

  it('quien no tiene cuenta, o no se sabe, no tiene estado: no se inventa uno', () => {
    expect(estadoPorCuenta(null)).toBeNull();
    expect(estadoPorCuenta(undefined)).toBeNull();
    expect(estadoPorCuenta('OTRO')).toBeNull();
  });
});

describe('etiquetas y pastillas del estado por cuenta', () => {
  it('tienen una etiqueta y una pastilla para cada estado', () => {
    expect(ETIQUETA_ESTADO_POR_CUENTA).toEqual({
      activo: 'Activo',
      pendiente: 'Pendiente',
      bloqueado: 'Bloqueado',
      inactivo: 'Inactivo',
    });
    expect(BADGE_ESTADO_POR_CUENTA.bloqueado).toBe('moroso');
    expect(BADGE_ESTADO_POR_CUENTA.activo).toBe('activo');
    expect(BADGE_ESTADO_POR_CUENTA.pendiente).toBe('pendiente');
  });

  it('pastillaPorCuenta arma la pastilla del estado y devuelve null si no hay estado', () => {
    expect(pastillaPorCuenta('BLOQUEADA')).toEqual({ estado: 'moroso', etiqueta: 'Bloqueado' });
    expect(pastillaPorCuenta('ACTIVA')).toEqual({ estado: 'activo', etiqueta: 'Activo' });
    expect(pastillaPorCuenta(null)).toBeNull();
    expect(pastillaPorCuenta(undefined)).toBeNull();
  });
});

describe('filtrarPorEstadoDeCuenta', () => {
  const personas = [
    { id: 'a', estadoCuenta: 'ACTIVA' },
    { id: 'b', estadoCuenta: 'PENDIENTE' },
    { id: 'c', estadoCuenta: 'BLOQUEADA' },
    { id: 'd', estadoCuenta: 'INACTIVA' },
    { id: 'e', estadoCuenta: null },
    { id: 'f' },
  ];
  const ids = (filtro: Parameters<typeof filtrarPorEstadoDeCuenta>[1]): string[] =>
    filtrarPorEstadoDeCuenta(personas, filtro).map((p) => p.id);

  it('CA-68: cada filtro deja solo a las personas de ese estado y «todos» no filtra', () => {
    expect(ids('todos')).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(ids('activos')).toEqual(['a']);
    expect(ids('pendientes')).toEqual(['b']);
    expect(ids('bloqueados')).toEqual(['c']);
    expect(ids('inactivos')).toEqual(['d']);
  });
});
