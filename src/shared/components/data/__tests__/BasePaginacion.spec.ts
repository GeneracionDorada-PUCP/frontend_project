import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import BasePaginacion from '../BasePaginacion.vue';

describe('BasePaginacion', () => {
  it('limita los números visibles, permite avanzar y no emite la página actual', async () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 50, total: 1000 } });
    try {
      expect(wrapper.findAll('[aria-label^="Página "]').map((b) => b.text())).toEqual([
        '1',
        '49',
        '50',
        '51',
        '100',
      ]);
      expect(wrapper.text()).toContain('Mostrando 491–500 de 1000 registros');
      await wrapper.get('[aria-current="page"]').trigger('click');
      expect(wrapper.emitted('update:pagina')).toBeUndefined();
      await wrapper
        .findAll('button')
        .find((b) => b.text() === 'Siguiente')!
        .trigger('click');
      expect(wrapper.emitted('update:pagina')).toEqual([[51]]);
    } finally {
      wrapper.unmount();
    }
  });
});
