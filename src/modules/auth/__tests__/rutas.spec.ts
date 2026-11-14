import { describe, expect, it } from 'vitest';

import { rutasAuthPublicas } from '../rutas';

describe('rutasAuthPublicas', () => {
  it('registra la ruta raíz como la pantalla de inicio público', () => {
    const raiz = rutasAuthPublicas.find((ruta) => ruta.path === '/');

    expect(raiz?.name).toBe('home');
  });

  it.each([
    ['/recuperar-contrasena', 'recuperar-contrasena'],
    ['/restablecer-contrasena', 'restablecer-contrasena'],
  ])('registra %s como ruta pública llamada %s', (ruta, nombre) => {
    const registrada = rutasAuthPublicas.find((candidata) => candidata.path === ruta);

    expect(registrada?.name).toBe(nombre);
    expect(registrada?.meta?.publica).toBe(true);
  });

  it('no coloca la pantalla de inicio público en el menú lateral', () => {
    const raiz = rutasAuthPublicas.find((ruta) => ruta.path === '/');

    expect(raiz?.meta?.menu).toBeUndefined();
  });
});
