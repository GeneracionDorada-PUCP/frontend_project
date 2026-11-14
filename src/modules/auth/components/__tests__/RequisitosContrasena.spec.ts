import { mount } from '@vue/test-utils';
import { ref } from 'vue';
import { describe, expect, it } from 'vitest';

import { useReglasContrasena } from '../../composables/useReglasContrasena';
import RequisitosContrasena from '../RequisitosContrasena.vue';

interface Opciones {
  nueva?: string;
  confirmacion?: string;
  actual?: string;
  mostrarCoincidencia?: boolean;
  mostrarDistintaDeLaActual?: boolean;
}

function montar({ nueva = '', confirmacion = '', actual, ...props }: Opciones = {}) {
  const reglas = useReglasContrasena(
    ref(nueva),
    ref(confirmacion),
    actual === undefined ? undefined : ref(actual),
  );
  return mount(RequisitosContrasena, { props: { reglas, mostrarCoincidencia: false, ...props } });
}

const textos = (vista: ReturnType<typeof montar>): string[] =>
  vista.findAll('li').map((punto) => punto.text());

describe('RequisitosContrasena', () => {
  it('muestra el título y los cinco requisitos de la política', () => {
    const vista = montar();

    expect(vista.text()).toContain('Requisitos de seguridad:');
    expect(textos(vista)).toEqual([
      'Mínimo 8 caracteres',
      'Al menos una letra mayúscula',
      'Al menos una letra minúscula',
      'Al menos un número',
      'Al menos un símbolo especial (!@#$%...)',
    ]);
  });

  it('marca como cumplidos los requisitos que cumple la contraseña, en vivo', () => {
    expect(montar({ nueva: 'abc' }).findAll('.requisitos__item--cumplido')).toHaveLength(1);
    expect(montar({ nueva: 'Clave2026!' }).findAll('.requisitos__item--cumplido')).toHaveLength(5);
  });

  it('no muestra la línea de coincidencia ni la de «distinta de la actual» por omisión', () => {
    const vista = montar({ nueva: 'Clave2026!', confirmacion: 'Clave2026!', actual: 'Otra2026!' });

    expect(textos(vista)).toHaveLength(5);
  });

  it('con «mostrarCoincidencia» agrega «Las contraseñas coinciden» y la marca según la confirmación', () => {
    const igual = montar({
      nueva: 'Clave2026!',
      confirmacion: 'Clave2026!',
      mostrarCoincidencia: true,
    });
    const distinta = montar({
      nueva: 'Clave2026!',
      confirmacion: 'Otra',
      mostrarCoincidencia: true,
    });

    expect(textos(igual)).toContain('Las contraseñas coinciden');
    expect(igual.findAll('.requisitos__item--cumplido')).toHaveLength(6);
    expect(textos(distinta)).toContain('Las contraseñas coinciden');
    expect(distinta.findAll('.requisitos__item--cumplido')).toHaveLength(5);
  });

  it('con «mostrarDistintaDeLaActual» agrega «Distinta de la contraseña actual» y la marca según la regla', () => {
    const distinta = montar({
      nueva: 'Clave2026!',
      actual: 'Otra2026!',
      mostrarDistintaDeLaActual: true,
    });
    const igual = montar({
      nueva: 'Clave2026!',
      actual: 'Clave2026!',
      mostrarDistintaDeLaActual: true,
    });

    expect(textos(distinta)).toContain('Distinta de la contraseña actual');
    expect(distinta.findAll('.requisitos__item--cumplido')).toHaveLength(6);
    expect(textos(igual)).toContain('Distinta de la contraseña actual');
    expect(igual.findAll('.requisitos__item--cumplido')).toHaveLength(5);
  });

  it('anuncia los cambios a los lectores de pantalla sin interrumpir', () => {
    expect(montar().find('.requisitos').attributes('aria-live')).toBe('polite');
  });
});
