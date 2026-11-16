import { describe, expect, it } from 'vitest';

import { etiquetaEstadoCuenta } from '../estadoCuenta';

describe('etiquetaEstadoCuenta', () => {
  it('CA-12: traduce los cuatro estados de la cuenta a su etiqueta legible', () => {
    expect(etiquetaEstadoCuenta('ACTIVA')).toBe('Activa');
    expect(etiquetaEstadoCuenta('PENDIENTE')).toBe('Pendiente');
    expect(etiquetaEstadoCuenta('BLOQUEADA')).toBe('Bloqueada');
    expect(etiquetaEstadoCuenta('INACTIVA')).toBe('Inactiva');
  });

  it('CA-12: un estado desconocido se muestra tal cual y la ausencia de estado se indica', () => {
    expect(etiquetaEstadoCuenta('OTRO')).toBe('OTRO');
    expect(etiquetaEstadoCuenta(null)).toBe('Sin estado');
  });
});
