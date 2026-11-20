import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';

import SeleccionCursos from '../components/SeleccionCursos.vue';
import type { ComponenteCurricularItem } from '../types/usuarios';

const CURSOS: ComponenteCurricularItem[] = [
  { id: 'c1', nombre: 'Matemática', codigo: 'MAT' },
  { id: 'c2', nombre: 'Física', codigo: 'FIS' },
  { id: 'c3', nombre: 'Historia', codigo: 'HIS' },
];

function montar(seleccion: string[] = [], cargando = false): ReturnType<typeof mount> {
  return mount(SeleccionCursos, {
    props: {
      cursos: CURSOS,
      seleccion,
      cargando,
      'onUpdate:seleccion': () => undefined,
    },
  });
}

describe('SeleccionCursos', () => {
  it('CA-17: muestra un chip por curso con su código y marca los seleccionados', () => {
    const wrapper = montar(['c2']);

    const chips = wrapper.findAll('button');
    expect(chips.map((c) => c.text())).toEqual([
      'Matemática (MAT)',
      'Física (FIS)',
      'Historia (HIS)',
    ]);
    expect(chips.map((c) => c.attributes('aria-pressed'))).toEqual(['false', 'true', 'false']);
  });

  it('CA-17: al pulsar un chip emite la selección con ese curso agregado', async () => {
    const wrapper = montar(['c2']);

    await wrapper.findAll('button')[0]!.trigger('click');

    expect(wrapper.emitted('update:seleccion')).toEqual([[['c2', 'c1']]]);
  });

  it('CA-17: al pulsar un chip marcado emite la selección sin ese curso', async () => {
    const wrapper = montar(['c1', 'c2']);

    await wrapper.findAll('button')[0]!.trigger('click');

    expect(wrapper.emitted('update:seleccion')).toEqual([[['c2']]]);
  });

  it('CA-17: muestra su título y con sinTitulo lo oculta para que lo ponga quien lo usa', () => {
    const conTitulo = montar();
    expect(conTitulo.find('h3').text()).toBe('Cursos que puede enseñar');

    const sinTitulo = mount(SeleccionCursos, {
      props: { cursos: CURSOS, seleccion: [], sinTitulo: true },
    });
    expect(sinTitulo.find('h3').exists()).toBe(false);
    expect(sinTitulo.findAll('button')).toHaveLength(3);
  });

  it('mientras carga muestra el cargador y ningún chip', () => {
    const wrapper = montar([], true);

    expect(wrapper.findComponent(BaseLoader).exists()).toBe(true);
    expect(wrapper.find('button').exists()).toBe(false);
  });
});
