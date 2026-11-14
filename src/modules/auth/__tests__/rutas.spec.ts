import { describe, expect, it } from 'vitest';

import { rutasAuthPrivadas, rutasAuthPublicas } from '../rutas';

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

describe('rutasAuthPrivadas', () => {
  const ruta = rutasAuthPrivadas.find((candidata) => candidata.name === 'cambiar-contrasena');

  it('registra la página «Cambiar contraseña» bajo Mi Perfil', () => {
    expect(ruta?.path).toBe('mi-perfil/cambiar-contrasena');
    expect(ruta?.meta?.titulo).toBe('Cambiar contraseña');
  });

  it('es una ruta privada para todos los roles y no aparece en el menú lateral', () => {
    expect(ruta).toBeDefined();
    expect(ruta?.meta?.publica).toBeUndefined();
    expect(ruta?.meta?.roles).toBeUndefined();
    expect(ruta?.meta?.menu).toBeUndefined();
  });
});
