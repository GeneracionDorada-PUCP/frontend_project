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
