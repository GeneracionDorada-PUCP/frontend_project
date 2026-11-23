import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { Mail } from '@lucide/vue';

import BaseCardPersona from '../BaseCardPersona.vue';

describe('BaseCardPersona', () => {
  it('renderiza nombre, dato complementario y acción por defecto', () => {
    const wrapper = mount(BaseCardPersona, {
      props: {
        nombre: 'Ana Ruiz García',
        datoComplementario: '5.º B · Primaria',
      },
    });

    expect(wrapper.find('.base-card-persona__nombre').text()).toBe('Ana Ruiz García');
    expect(wrapper.find('.base-card-persona__subtitulo').text()).toBe('5.º B · Primaria');
    expect(wrapper.find('.base-card-persona__accion').text()).toContain('Ver detalle');
  });

  it('renderiza badge de estado cuando se proporciona', () => {
    const wrapper = mount(BaseCardPersona, {
      props: {
        nombre: 'Carlos Mendoza',
        estado: 'activo',
      },
    });

    expect(wrapper.find('.base-badge-estado').exists()).toBe(true);
    expect(wrapper.find('.base-badge-estado').text()).toBe('Activo');
  });

  it('renderiza lista de datos con icono', () => {
    const wrapper = mount(BaseCardPersona, {
      props: {
        nombre: 'Lucía Fernández',
        datos: [
          { icono: Mail, texto: 'lucia@colegio.edu.pe' },
          { texto: 'Tel: 987654321' },
        ],
      },
    });

    const items = wrapper.findAll('.base-card-persona__dato-item');
    expect(items).toHaveLength(2);
    expect(items[0]!.text()).toContain('lucia@colegio.edu.pe');
  });

  it('emite evento click al interactuar si es clicable', async () => {
    const wrapper = mount(BaseCardPersona, {
      props: {
        nombre: 'Mario Vargas',
        clicable: true,
      },
    });

    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);

    await wrapper.trigger('keydown.enter');
    expect(wrapper.emitted('click')).toHaveLength(2);
  });
});
