import { describe, expect, it } from 'vitest';

import { textoMotivoBloqueo, textosConfirmacion } from '../bloqueo';

describe('textoMotivoBloqueo', () => {
  it('CA-67: explica la propia cuenta y el único administrador activo', () => {
    expect(textoMotivoBloqueo('CUENTA_PROPIA')).toBe('No puede bloquear su propia cuenta.');
    expect(textoMotivoBloqueo('ULTIMO_ADMINISTRADOR')).toBe(
      'Es el único administrador activo: no se puede bloquear.',
    );
  });

  it('un motivo sin texto propio cae en una frase genérica y sin motivo no dice nada', () => {
    expect(textoMotivoBloqueo('CUENTA_INACTIVA')).toBe(
      'No se puede cambiar el estado de esta cuenta.',
    );
    expect(textoMotivoBloqueo(null)).toBe('');
  });
});

describe('textosConfirmacion', () => {
  it('CA-65: bloquear nombra a la persona, avisa del cierre de sesión y es una acción de peligro', () => {
    const textos = textosConfirmacion('BLOQUEAR', 'Ana Quispe', false);

    expect(textos.titulo).toBe('¿Bloquear a Ana Quispe?');
    expect(textos.mensaje).toBe(
      'No podrá iniciar sesión y se cerrará la sesión que tenga abierta. Usted podrá desbloquearla cuando quiera.',
    );
    expect(textos.textoConfirmar).toBe('Bloquear usuario');
    expect(textos.peligro).toBe(true);
  });

  it('CA-65: si es el único Director suma el aviso de que el colegio se queda sin Director', () => {
    const textos = textosConfirmacion('BLOQUEAR', 'Rosa Díaz', true);

    expect(textos.mensaje).toContain('El colegio se quedará sin Director activo.');
  });

  it('CA-66: desbloquear explica que volverá con su contraseña actual y no es de peligro', () => {
    const textos = textosConfirmacion('DESBLOQUEAR', 'Ana Quispe', false);

    expect(textos.titulo).toBe('¿Desbloquear a Ana Quispe?');
    expect(textos.mensaje).toBe(
      'Podrá volver a iniciar sesión con su contraseña actual. Si aún no cambió su contraseña temporal, deberá cambiarla en su primer acceso.',
    );
    expect(textos.textoConfirmar).toBe('Desbloquear usuario');
    expect(textos.peligro).toBeFalsy();
  });
});
