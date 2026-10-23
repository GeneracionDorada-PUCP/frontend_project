import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BasePaginacion from '../BasePaginacion.vue';

function montar(props: {
  total: number;
  tamanoPagina: number;
  pagina?: number;
  etiqueta?: string;
}) {
  return mount(BasePaginacion, { props });
}

/** Textos de los botones de número de página y de los saltos, en orden. */
function numerosVisibles(wrapper: ReturnType<typeof montar>): string[] {
  return wrapper
    .findAll('.base-paginacion__navegacion > button, .base-paginacion__salto')
    .map((elemento) => elemento.text())
    .filter((texto) => !texto.includes('Anterior') && !texto.includes('Siguiente'));
}

describe('BasePaginacion', () => {
  it('resume qué elementos se muestran del total', () => {
    const wrapper = montar({ total: 25, tamanoPagina: 10, pagina: 3, etiqueta: 'secciones' });

    expect(wrapper.find('.base-paginacion__resumen').text()).toBe(
      'Mostrando 21 – 25 de 25 secciones',
    );
  });

  it('usa "registros" si no se indica qué se lista', () => {
    const wrapper = montar({ total: 3, tamanoPagina: 10 });

    expect(wrapper.text()).toContain('Mostrando 1 – 3 de 3 registros');
  });

  it('sin elementos lo indica y no muestra botones', () => {
    const wrapper = montar({ total: 0, tamanoPagina: 10, etiqueta: 'secciones' });

    expect(wrapper.find('.base-paginacion__resumen').text()).toBe('Sin secciones');
    expect(wrapper.find('nav').exists()).toBe(false);
  });

  it('con una sola página no muestra la navegación', () => {
    expect(montar({ total: 8, tamanoPagina: 10 }).find('nav').exists()).toBe(false);
  });

  it('muestra todas las páginas cuando son pocas', () => {
    expect(numerosVisibles(montar({ total: 45, tamanoPagina: 10 }))).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
    ]);
  });

  it('con muchas páginas resume con "…" alrededor de la actual', () => {
    const wrapper = montar({ total: 200, tamanoPagina: 10, pagina: 10 });

    expect(numerosVisibles(wrapper)).toEqual(['1', '…', '9', '10', '11', '…', '20']);
  });

  it('marca la página actual', () => {
    const wrapper = montar({ total: 30, tamanoPagina: 10, pagina: 2 });
    const actual = wrapper.find('[aria-current="page"]');

    expect(actual.text()).toBe('2');
    expect(actual.classes()).toContain('base-paginacion__boton--actual');
  });

  it('al pulsar un número o Siguiente avisa la nueva página', async () => {
    const wrapper = montar({ total: 30, tamanoPagina: 10, pagina: 1 });

    await wrapper.find('[aria-label="Página 3"]').trigger('click');
    await wrapper.setProps({ pagina: 3 });
    const botones = wrapper.findAll('button');
    await botones[0]?.trigger('click');

    expect(wrapper.emitted('update:pagina')).toEqual([[3], [2]]);
  });

  it('deshabilita Anterior en la primera página y Siguiente en la última', async () => {
    const wrapper = montar({ total: 30, tamanoPagina: 10, pagina: 1 });
    const anterior = () => wrapper.findAll('button')[0];
    const siguiente = () => {
      const botones = wrapper.findAll('button');
      return botones[botones.length - 1];
    };

    expect(anterior()?.attributes('disabled')).toBeDefined();
    expect(siguiente()?.attributes('disabled')).toBeUndefined();

    await wrapper.setProps({ pagina: 3 });

    expect(anterior()?.attributes('disabled')).toBeUndefined();
    expect(siguiente()?.attributes('disabled')).toBeDefined();
  });
});
