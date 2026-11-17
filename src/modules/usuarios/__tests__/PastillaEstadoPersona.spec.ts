import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import PastillaEstadoPersona from '../components/PastillaEstadoPersona.vue';

describe('PastillaEstadoPersona', () => {
  it.each([
    ['ACTIVO', 'Activo'],
    ['INACTIVO', 'Inactivo'],
    ['PENDIENTE', 'Pendiente'],
    ['BLOQUEADO', 'Bloqueado'],
  ] as const)('CA-68: el estado %s se muestra como «%s»', (estado, etiqueta) => {
    const wrapper = mount(PastillaEstadoPersona, { props: { estado, perfil: 'docente' } });

    expect(wrapper.text()).toBe(etiqueta);
  });

  it('sin estado no muestra nada: no se inventa uno', () => {
    expect(
      mount(PastillaEstadoPersona, { props: { estado: null, perfil: 'apoderado' } }).text(),
    ).toBe('');
    expect(mount(PastillaEstadoPersona, { props: { perfil: 'estudiante' } }).text()).toBe('');
  });

  it('CA-68: el estudiante inactivo lleva el texto que explica qué significa', () => {
    const wrapper = mount(PastillaEstadoPersona, {
      props: { estado: 'INACTIVO', perfil: 'estudiante' },
    });

    expect(wrapper.attributes('title')).toBe('No tiene matrícula vigente en el año escolar activo');
  });

  it('un docente inactivo no lleva ese texto', () => {
    const wrapper = mount(PastillaEstadoPersona, {
      props: { estado: 'INACTIVO', perfil: 'docente' },
    });

    expect(wrapper.attributes('title')).toBeUndefined();
  });
});
