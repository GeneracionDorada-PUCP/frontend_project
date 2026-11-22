import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { MapPin } from '@lucide/vue';

import BaseCabeceraEntidad from '../BaseCabeceraEntidad.vue';

describe('BaseCabeceraEntidad', () => {
  it('renderiza zona superior, avatar y nombre de la entidad', () => {
    const wrapper = mount(BaseCabeceraEntidad, {
      props: {
        nombre: 'María Ramos Gómez',
      },
    });

    expect(wrapper.find('.base-cabecera-entidad__banda').exists()).toBe(true);
    expect(wrapper.find('.base-cabecera-entidad__avatar').exists()).toBe(true);
    expect(wrapper.find('.base-cabecera-entidad__nombre').text()).toBe('María Ramos Gómez');
  });

  it('renderiza badge de estado cuando se especifica', () => {
    const wrapper = mount(BaseCabeceraEntidad, {
      props: {
        nombre: 'Juan Pérez',
        estado: 'presente',
      },
    });

    expect(wrapper.find('.base-badge-estado').exists()).toBe(true);
    expect(wrapper.find('.base-badge-estado').text()).toBe('Presente');
  });

  it('renderiza metadatos en línea', () => {
    const wrapper = mount(BaseCabeceraEntidad, {
      props: {
        nombre: 'Sede Central',
        metadatos: [
          { icono: MapPin, texto: 'Av. Las Palmeras 123' },
          { texto: 'Capacidad: 500 alumnos' },
        ],
      },
    });

    const items = wrapper.findAll('.base-cabecera-entidad__meta-item');
    expect(items).toHaveLength(2);
    expect(items[0]!.text()).toContain('Av. Las Palmeras 123');
  });

  it('renderiza slot de acciones si se pasa', () => {
    const wrapper = mount(BaseCabeceraEntidad, {
      props: {
        nombre: 'Pedro Castillo',
      },
      slots: {
        acciones: '<button class="btn-test">Editar</button>',
      },
    });

    expect(wrapper.find('.btn-test').exists()).toBe(true);
  });
});
