import { describe, expect, it } from 'vitest';

import { iniciales, nombreCompleto } from '@/shared/utils/personas';

describe('nombreCompleto', () => {
  it('pone los nombres primero y luego los dos apellidos', () => {
    expect(
      nombreCompleto({ nombres: 'Ana María', apellidoPaterno: 'Quispe', apellidoMaterno: 'Rojas' }),
    ).toBe('Ana María Quispe Rojas');
  });

  it('sin apellido materno no deja espacios de más', () => {
    expect(
      nombreCompleto({ nombres: 'Ana', apellidoPaterno: 'Quispe', apellidoMaterno: null }),
    ).toBe('Ana Quispe');
    expect(nombreCompleto({ nombres: 'Ana', apellidoPaterno: 'Quispe' })).toBe('Ana Quispe');
  });
});

describe('iniciales', () => {
  it('toma la primera letra del nombre y del apellido paterno, en mayúscula', () => {
    expect(iniciales({ nombres: 'ana', apellidoPaterno: 'quispe' })).toBe('AQ');
  });
});
