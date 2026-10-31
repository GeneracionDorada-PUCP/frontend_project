import { describe, expect, it } from 'vitest';

import { crearToken } from '@/modules/auth/utils/__tests__/crearToken';
import { leerSesionDeToken, segundosDeAviso } from '@/modules/auth/utils/sesionDeToken';

describe('leerSesionDeToken', () => {
  it('lee la emisión, el vencimiento y cuántas veces se extendió la sesión', () => {
    const token = crearToken({ sub: 'cta-1', iat: 1_000, exp: 2_800, ext: 1 });

    expect(leerSesionDeToken(token)).toEqual({ emitidoEn: 1_000, expiraEn: 2_800, extensiones: 1 });
  });

  it('un token sin el dato de extensiones cuenta cero', () => {
    const token = crearToken({ iat: 1_000, exp: 2_800 });

    expect(leerSesionDeToken(token)?.extensiones).toBe(0);
  });

  it('lee los caracteres con tilde del payload sin romperse', () => {
    const token = crearToken({ iat: 1_000, exp: 2_800, correo: 'ñandú@colegio.edu.pe' });

    expect(leerSesionDeToken(token)).not.toBeNull();
  });

  it.each([null, '', 'no-es-un-token', 'a.b.c', `a.${btoa('{"sin":"fechas"}')}.c`])(
    'devuelve null con %j',
    (token) => {
      expect(leerSesionDeToken(token)).toBeNull();
    },
  );
});

describe('segundosDeAviso', () => {
  it.each([
    [1800, 180],
    [240, 24],
    [60, 10],
    [7200, 300],
    [20, 10],
    [10, 5],
  ])('con un token de %i segundos avisa %i segundos antes', (vida, esperado) => {
    expect(segundosDeAviso(vida)).toBe(esperado);
  });
});
