import { describe, expect, it } from 'vitest';

import { rutasAuth } from '../rutas';

describe('rutasAuth', () => {
  it('registra la ruta raíz como la pantalla de inicio público', () => {
    const raiz = rutasAuth.find((ruta) => ruta.path === '/');

    expect(raiz?.name).toBe('home');
  });

  it('no coloca la pantalla de inicio público en el menú lateral', () => {
    const raiz = rutasAuth.find((ruta) => ruta.path === '/');

    expect(raiz?.meta?.menu).toBeUndefined();
  });
});
