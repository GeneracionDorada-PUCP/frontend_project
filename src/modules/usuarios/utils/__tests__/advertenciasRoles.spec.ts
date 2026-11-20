import { describe, expect, it } from 'vitest';

import { textosDeAdvertencias } from '../advertenciasRoles';

describe('textosDeAdvertencias', () => {
  it('CA-12: da la frase, en «usted», de cada aviso sobre el Director', () => {
    expect(textosDeAdvertencias(['SIN_DIRECTOR', 'VARIOS_DIRECTORES'])).toEqual([
      'El colegio no tiene un Director activo.',
      'Hay más de un Director activo. Debe quedar uno solo.',
    ]);
  });

  it('CA-12: sin avisos devuelve una lista vacía', () => {
    expect(textosDeAdvertencias([])).toEqual([]);
  });
});
