import { ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { useReglasContrasena } from '../useReglasContrasena';

function reglas(nueva: string, confirmacion = '') {
  return useReglasContrasena(ref(nueva), ref(confirmacion));
}

describe('useReglasContrasena', () => {
  it('exige al menos 8 caracteres', () => {
    expect(reglas('Abc1!de').tieneLongitud.value).toBe(false);
    expect(reglas('Abc1!def').tieneLongitud.value).toBe(true);
  });

  it('exige una letra mayúscula', () => {
    expect(reglas('abc123!!').tieneMayuscula.value).toBe(false);
    expect(reglas('Abc123!!').tieneMayuscula.value).toBe(true);
  });

  it('exige una letra minúscula', () => {
    expect(reglas('ABC123!!').tieneMinuscula.value).toBe(false);
    expect(reglas('ABc123!!').tieneMinuscula.value).toBe(true);
  });

  it('exige un número', () => {
    expect(reglas('Abcdef!!').tieneNumero.value).toBe(false);
    expect(reglas('Abcdef1!').tieneNumero.value).toBe(true);
  });

  it('exige un símbolo especial', () => {
    expect(reglas('Abcdef12').tieneSimbolo.value).toBe(false);
    expect(reglas('Abcdef1!').tieneSimbolo.value).toBe(true);
  });

  it('la confirmación coincide solo si no está vacía y es igual a la contraseña', () => {
    expect(reglas('Clave2026!', '').contrasenasCoinciden.value).toBe(false);
    expect(reglas('Clave2026!', 'Clave2026?').contrasenasCoinciden.value).toBe(false);
    expect(reglas('Clave2026!', 'Clave2026!').contrasenasCoinciden.value).toBe(true);
  });

  it('el formulario es válido solo cuando se cumplen todos los requisitos y la confirmación coincide', () => {
    expect(reglas('Clave2026!', 'Clave2026!').formularioValido.value).toBe(true);
    expect(reglas('Clave2026!', 'Otra2026!').formularioValido.value).toBe(false);
    expect(reglas('clave2026!', 'clave2026!').formularioValido.value).toBe(false);
    expect(reglas('', '').formularioValido.value).toBe(false);
  });

  describe('con la contraseña actual', () => {
    function conActual(nueva: string, actual: string, confirmacion = nueva) {
      return useReglasContrasena(ref(nueva), ref(confirmacion), ref(actual));
    }

    it('sin contraseña actual, «distinta de la actual» vale siempre true y no afecta a la validez', () => {
      expect(reglas('Clave2026!', 'Clave2026!').distintaDeLaActual.value).toBe(true);
      expect(reglas('', '').distintaDeLaActual.value).toBe(true);
      expect(reglas('Clave2026!', 'Clave2026!').formularioValido.value).toBe(true);
    });

    it('la nueva igual a la actual no es distinta', () => {
      expect(conActual('Clave2026!', 'Clave2026!').distintaDeLaActual.value).toBe(false);
    });

    it('la nueva distinta de la actual sí lo es', () => {
      expect(conActual('Clave2026!', 'Otra2026!').distintaDeLaActual.value).toBe(true);
    });

    it('la nueva vacía no cuenta como distinta', () => {
      expect(conActual('', 'Otra2026!').distintaDeLaActual.value).toBe(false);
    });

    it('el formulario no es válido si la nueva es igual a la actual, aunque cumpla todo lo demás', () => {
      expect(conActual('Clave2026!', 'Clave2026!').formularioValido.value).toBe(false);
      expect(conActual('Clave2026!', 'Otra2026!').formularioValido.value).toBe(true);
    });

    it('reacciona cuando cambia la contraseña actual', () => {
      const actual = ref('Clave2026!');
      const resultado = useReglasContrasena(ref('Clave2026!'), ref('Clave2026!'), actual);

      expect(resultado.formularioValido.value).toBe(false);
      actual.value = 'Otra2026!';

      expect(resultado.formularioValido.value).toBe(true);
    });
  });

  it('se actualiza cuando cambian los valores', () => {
    const nueva = ref('');
    const confirmacion = ref('');
    const resultado = useReglasContrasena(nueva, confirmacion);

    expect(resultado.formularioValido.value).toBe(false);
    nueva.value = 'Clave2026!';
    confirmacion.value = 'Clave2026!';

    expect(resultado.formularioValido.value).toBe(true);
  });
});
