import { computed, type ComputedRef, type Ref } from 'vue';

/** Resultado de evaluar, en vivo, una contraseña nueva y su confirmación contra la política del sistema. */
export interface ReglasContrasena {
  /** Al menos 8 caracteres. */
  tieneLongitud: ComputedRef<boolean>;
  /** Al menos una letra mayúscula. */
  tieneMayuscula: ComputedRef<boolean>;
  /** Al menos una letra minúscula. */
  tieneMinuscula: ComputedRef<boolean>;
  /** Al menos un número. */
  tieneNumero: ComputedRef<boolean>;
  /** Al menos un símbolo especial. */
  tieneSimbolo: ComputedRef<boolean>;
  /** La confirmación no está vacía y es igual a la contraseña. */
  contrasenasCoinciden: ComputedRef<boolean>;
  /**
   * La contraseña nueva no está vacía y es distinta de la actual. Sin contraseña actual (primer acceso y
   * restablecimiento) no hay con qué comparar y vale siempre `true`.
   */
  distintaDeLaActual: ComputedRef<boolean>;
  /** Se cumplen todos los requisitos y la confirmación coincide. */
  formularioValido: ComputedRef<boolean>;
}

/** Las cinco reglas sobre la propia contraseña (longitud y composición), sin la confirmación. */
type ReglasDeComposicion = Pick<
  ReglasContrasena,
  'tieneLongitud' | 'tieneMayuscula' | 'tieneMinuscula' | 'tieneNumero' | 'tieneSimbolo'
>;

function reglasDeComposicion(nueva: Ref<string>): ReglasDeComposicion {
  return {
    tieneLongitud: computed(() => nueva.value.length >= 8),
    tieneMayuscula: computed(() => /[A-Z]/.test(nueva.value)),
    tieneMinuscula: computed(() => /[a-z]/.test(nueva.value)),
    tieneNumero: computed(() => /\d/.test(nueva.value)),
    tieneSimbolo: computed(() => /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(nueva.value)),
  };
}

/**
 * Reglas de la política de contraseña, las mismas que valida el backend (de 8 a 72 caracteres, con
 * mayúscula, minúscula, número y símbolo). Las usan por igual el primer acceso, el restablecimiento y el
 * cambio de contraseña, para que la pantalla y el servidor no puedan desfasarse.
 *
 * @param nueva - Contraseña nueva que se está escribiendo.
 * @param confirmacion - Confirmación de la contraseña nueva.
 * @param actual - Contraseña actual, solo cuando quien cambia ya tiene una (cambio desde el perfil); la nueva
 * debe ser distinta de ella.
 */
export function useReglasContrasena(
  nueva: Ref<string>,
  confirmacion: Ref<string>,
  actual?: Ref<string>,
): ReglasContrasena {
  const composicion = reglasDeComposicion(nueva);
  const contrasenasCoinciden = computed(
    () => nueva.value.length > 0 && nueva.value === confirmacion.value,
  );
  const distintaDeLaActual = computed(
    () => actual === undefined || (nueva.value.length > 0 && nueva.value !== actual.value),
  );
  const formularioValido = computed(
    () =>
      Object.values(composicion).every((regla) => regla.value) &&
      contrasenasCoinciden.value &&
      distintaDeLaActual.value,
  );

  return { ...composicion, contrasenasCoinciden, distintaDeLaActual, formularioValido };
}
