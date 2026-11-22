import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BasePersona from '@/shared/components/data/BasePersona.vue';

const persona = { nombres: 'ana maría', apellidoPaterno: 'quispe', apellidoMaterno: 'rojas' };

describe('BasePersona', () => {
  it('muestra el avatar con las iniciales, el nombre completo y la línea secundaria', () => {
    const wrapper = mount(BasePersona, { props: { persona, subtitulo: 'DNI 12345678' } });

    expect(wrapper.find('.base-persona__avatar').text()).toBe('AQ');
    expect(wrapper.find('.base-persona__nombre').text()).toBe('ana maría quispe rojas');
    expect(wrapper.find('.base-persona__subtitulo').text()).toBe('DNI 12345678');
  });

  it('el avatar es decorativo: el nombre ya lo dice el texto', () => {
    const wrapper = mount(BasePersona, { props: { persona } });

    expect(wrapper.find('.base-persona__avatar').attributes('aria-hidden')).toBe('true');
  });

  it('sin línea secundaria no la dibuja', () => {
    const wrapper = mount(BasePersona, { props: { persona } });

    expect(wrapper.find('.base-persona__subtitulo').exists()).toBe(false);
  });

  it('sin apellido materno no deja espacios de más', () => {
    const wrapper = mount(BasePersona, {
      props: { persona: { nombres: 'Ana', apellidoPaterno: 'Quispe', apellidoMaterno: null } },
    });

    expect(wrapper.find('.base-persona__nombre').text()).toBe('Ana Quispe');
  });

  it('el contenido por defecto va junto al nombre (por ejemplo, una etiqueta)', () => {
    const wrapper = mount(BasePersona, {
      props: { persona },
      slots: { default: '<span class="etiqueta">Usted</span>' },
    });

    expect(wrapper.find('.base-persona__nombre .etiqueta').text()).toBe('Usted');
  });
});
