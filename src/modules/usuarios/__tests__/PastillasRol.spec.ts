import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import PastillasRol from '../components/PastillasRol.vue';

function textos(roles: readonly string[], ocultar?: readonly string[]): string[] {
  const wrapper = mount(PastillasRol, { props: { roles, ocultar } });
  return wrapper.findAll('.pastilla-rol').map((pastilla) => pastilla.text());
}

describe('PastillasRol', () => {
  it('CA-16: muestra los roles siempre en el orden canónico, sin importar el recibido', () => {
    expect(textos(['Estudiante', 'Tutor', 'Docente', 'Administrador', 'Director'])).toEqual([
      'Director',
      'Administrador',
      'Docente',
      'Tutor',
      'Estudiante',
    ]);
    expect(textos(['Apoderado', 'Docente'])).toEqual(['Docente', 'Apoderado']);
  });

  it('CA-16: omite los roles indicados en «ocultar»', () => {
    expect(textos(['Docente', 'Tutor', 'Director'], ['Docente'])).toEqual(['Director', 'Tutor']);
  });

  it('CA-16: no pinta nada cuando no queda ningún rol por mostrar', () => {
    const solodocente = mount(PastillasRol, {
      props: { roles: ['Docente'], ocultar: ['Docente'] },
    });
    const sinRoles = mount(PastillasRol, { props: { roles: [] } });

    expect(solodocente.find('.pastillas-rol').exists()).toBe(false);
    expect(sinRoles.find('.pastillas-rol').exists()).toBe(false);
  });

  it('CA-16: cada rol lleva su propia clase de color', () => {
    const wrapper = mount(PastillasRol, {
      props: {
        roles: ['Director', 'Administrador', 'Docente', 'Tutor', 'Apoderado', 'Estudiante'],
      },
    });
    const clases = wrapper.findAll('.pastilla-rol').map((p) => p.classes());

    expect(clases.map((c) => c.find((nombre) => nombre.startsWith('pastilla-rol--')))).toEqual([
      'pastilla-rol--director',
      'pastilla-rol--administrador',
      'pastilla-rol--docente',
      'pastilla-rol--tutor',
      'pastilla-rol--apoderado',
      'pastilla-rol--estudiante',
    ]);
  });
});
