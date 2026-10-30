import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import CampoSeccion from '@/modules/asistencia/components/CampoSeccion.vue';

describe('CampoSeccion', () => {
  it('muestra la etiqueta «Sección» arriba y el valor recibido', () => {
    const wrapper = mount(CampoSeccion, { props: { seccion: '3ro de Secundaria A' } });

    expect(wrapper.find('.campo-seccion__etiqueta').text()).toBe('Sección');
    expect(wrapper.find('.campo-seccion__valor').text()).toBe('3ro de Secundaria A');
  });
});
