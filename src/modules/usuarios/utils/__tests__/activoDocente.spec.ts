import { describe, expect, it } from 'vitest';

import { etiquetaAccionActivo, textosConfirmacionActivo } from '../activoDocente';

describe('etiquetaAccionActivo', () => {
  it('CA-77: ofrece inactivar a un docente activo y activar a uno inactivo', () => {
    expect(etiquetaAccionActivo(true)).toBe('Inactivar docente');
    expect(etiquetaAccionActivo(false)).toBe('Activar docente');
  });
});

describe('textosConfirmacionActivo', () => {
  it('CA-77: inactivar nombra al docente y explica qué limita y qué no se libera solo', () => {
    const textos = textosConfirmacionActivo('Ana Quispe', true);

    expect(textos.titulo).toBe('¿Inactivar a Ana Quispe?');
    expect(textos.mensaje).toContain('podrá iniciar sesión y ver su horario');
    expect(textos.mensaje).toContain('no podrá registrar calificaciones ni asistencia');
    expect(textos.mensaje).toContain('no se liberan solas');
    expect(textos.textoConfirmar).toBe('Inactivar docente');
    expect(textos.peligro).toBe(true);
  });

  it('CA-77: activar explica que vuelve a actuar como docente', () => {
    const textos = textosConfirmacionActivo('Ana Quispe', false);

    expect(textos.titulo).toBe('¿Activar a Ana Quispe?');
    expect(textos.mensaje).toContain('volverá a poder');
    expect(textos.textoConfirmar).toBe('Activar docente');
    expect(textos.peligro).toBeFalsy();
  });
});
