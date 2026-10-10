import { describe, expect, it } from 'vitest';

import { rutasAuthPublicas } from '../rutas';

describe('rutasAuthPublicas', () => {
  it('registra la ruta raíz como la pantalla de inicio público', () => {
    const raiz = rutasAuthPublicas.find((ruta) => ruta.path === '/');

    expect(raiz?.name).toBe('home');
  });

  it('no coloca la pantalla de inicio público en el menú lateral', () => {
    const raiz = rutasAuthPublicas.find((ruta) => ruta.path === '/');

    expect(raiz?.meta?.menu).toBeUndefined();
  });
});
