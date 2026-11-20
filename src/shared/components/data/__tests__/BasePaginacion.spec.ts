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

  it('muestra un solo resumen de lo que se ve', () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 1, total: 23 } });

    const resumenes = wrapper.findAll('p, span').filter((e) => /Mostrando/.test(e.text()));
    expect(resumenes).toHaveLength(1);
    expect(resumenes[0]!.text()).toBe('Mostrando 1–10 de 23 registros');
    wrapper.unmount();
  });

  it('con `nombre` el resumen dice qué se está listando', () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 1, total: 3, nombre: 'secciones' } });

    expect(wrapper.text()).toContain('Mostrando 1–3 de 3 secciones');
    expect(wrapper.text()).not.toContain('registros');
    wrapper.unmount();
  });

  it('sin resultados el resumen lo dice con ceros', () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 1, total: 0, nombre: 'secciones' } });

    expect(wrapper.text()).toContain('Mostrando 0–0 de 0 secciones');
    wrapper.unmount();
  });

  it('`etiqueta` sigue siendo el nombre accesible de los controles', () => {
    const wrapper = mount(BasePaginacion, {
      props: { pagina: 1, total: 30, etiqueta: 'Paginación de estudiantes' },
    });

    expect(wrapper.get('nav').attributes('aria-label')).toBe('Paginación de estudiantes');
    wrapper.unmount();
  });

  it('con `nombre` y sin etiqueta los controles se llaman «Paginación de …»', () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 1, total: 30, nombre: 'secciones' } });

    expect(wrapper.get('nav').attributes('aria-label')).toBe('Paginación de secciones');
    wrapper.unmount();
  });

  it('con `nombre` los controles no se muestran si todo cabe en una página', () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 1, total: 3, nombre: 'secciones' } });

    expect(wrapper.find('nav').exists()).toBe(false);
    wrapper.unmount();
  });

  it('sin `nombre` los controles se muestran aunque haya una sola página', () => {
    const wrapper = mount(BasePaginacion, { props: { pagina: 1, total: 3 } });

    expect(wrapper.find('nav').exists()).toBe(true);
    wrapper.unmount();
  });
});
