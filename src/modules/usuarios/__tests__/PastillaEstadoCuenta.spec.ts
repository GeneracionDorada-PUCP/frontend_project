import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import PastillaEstadoCuenta from '../components/PastillaEstadoCuenta.vue';

describe('PastillaEstadoCuenta', () => {
  it.each([
    ['ACTIVA', 'Activo'],
    ['PENDIENTE', 'Pendiente'],
    ['BLOQUEADA', 'Bloqueado'],
    ['INACTIVA', 'Inactivo'],
  ])('CA-68: la cuenta %s se muestra como «%s»', (estadoCuenta, etiqueta) => {
    const wrapper = mount(PastillaEstadoCuenta, { props: { estadoCuenta } });

    expect(wrapper.text()).toBe(etiqueta);
  });

  it('sin cuenta, o sin el dato, no muestra nada: no se inventa un estado', () => {
    expect(mount(PastillaEstadoCuenta, { props: { estadoCuenta: null } }).text()).toBe('');
    expect(mount(PastillaEstadoCuenta).text()).toBe('');
  });
});
