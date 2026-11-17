import { describe, expect, it } from 'vitest';

import {
  activoParaServidor,
  BADGE_ESTADO_DOCENTE,
  estadoDeDocente,
  ETIQUETA_ESTADO_DOCENTE,
  filtrarPorEstado,
} from '../estadoDocente';

describe('estadoDeDocente', () => {
  it('CA-68: una cuenta bloqueada manda sobre el resto, aunque el docente esté inactivo', () => {
    expect(estadoDeDocente({ activo: true, estadoCuenta: 'BLOQUEADA' })).toBe('bloqueado');
    expect(estadoDeDocente({ activo: false, estadoCuenta: 'BLOQUEADA' })).toBe('bloqueado');
  });

  it('un docente inactivo se muestra inactivo aunque su cuenta esté pendiente', () => {
    expect(estadoDeDocente({ activo: false, estadoCuenta: 'PENDIENTE' })).toBe('inactivo');
    expect(estadoDeDocente({ activo: false, estadoCuenta: 'ACTIVA' })).toBe('inactivo');
  });

  it('un docente activo con la cuenta pendiente de primer acceso se muestra pendiente', () => {
    expect(estadoDeDocente({ activo: true, estadoCuenta: 'PENDIENTE' })).toBe('pendiente');
  });

  it('un docente activo con cuenta activa, sin cuenta o sin dato de la cuenta se muestra activo', () => {
    expect(estadoDeDocente({ activo: true, estadoCuenta: 'ACTIVA' })).toBe('activo');
    expect(estadoDeDocente({ activo: true, estadoCuenta: null })).toBe('activo');
    expect(estadoDeDocente({ activo: true })).toBe('activo');
  });
});

describe('etiquetas y pastillas del estado del docente', () => {
  it('tienen una etiqueta y una pastilla para cada estado', () => {
    expect(ETIQUETA_ESTADO_DOCENTE).toEqual({
      activo: 'Activo',
      inactivo: 'Inactivo',
      pendiente: 'Pendiente',
      bloqueado: 'Bloqueado',
    });
    expect(BADGE_ESTADO_DOCENTE.bloqueado).toBe('moroso');
    expect(BADGE_ESTADO_DOCENTE.activo).toBe('activo');
  });
});

describe('activoParaServidor', () => {
  it('solo los filtros de activos e inactivos viajan al servidor', () => {
    expect(activoParaServidor('activos')).toBe(true);
    expect(activoParaServidor('inactivos')).toBe(false);
    expect(activoParaServidor('pendientes')).toBeUndefined();
    expect(activoParaServidor('bloqueados')).toBeUndefined();
    expect(activoParaServidor('todos')).toBeUndefined();
  });
});

describe('filtrarPorEstado', () => {
  const docentes = [
    { id: 'a', activo: true, estadoCuenta: 'ACTIVA' },
    { id: 'b', activo: false, estadoCuenta: 'ACTIVA' },
    { id: 'c', activo: true, estadoCuenta: 'PENDIENTE' },
    { id: 'd', activo: true, estadoCuenta: 'BLOQUEADA' },
    { id: 'e', activo: false, estadoCuenta: 'BLOQUEADA' },
  ];
  const ids = (filtro: Parameters<typeof filtrarPorEstado>[1]): string[] =>
    filtrarPorEstado(docentes, filtro).map((d) => d.id);

  it('CA-68: cada filtro deja solo a los docentes de ese estado y «todos» no filtra', () => {
    expect(ids('todos')).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(ids('activos')).toEqual(['a']);
    expect(ids('inactivos')).toEqual(['b']);
    expect(ids('pendientes')).toEqual(['c']);
    expect(ids('bloqueados')).toEqual(['d', 'e']);
  });
});
