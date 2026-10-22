import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';

import BaseEstadoVacio from '../BaseEstadoVacio.vue';

const IconoDePrueba = defineComponent({
  render: () => h('svg', { class: 'icono-de-prueba' }),
});

describe('BaseEstadoVacio', () => {
  it('muestra el mensaje y un icono decorativo por defecto', () => {
    const vacio = mount(BaseEstadoVacio, { props: { mensaje: 'Aún no hay cursos' } });

    expect(vacio.text()).toContain('Aún no hay cursos');
    expect(vacio.find('.base-estado-vacio__icono').attributes('aria-hidden')).toBe('true');
  });

  it('usa el icono recibido', () => {
    const vacio = mount(BaseEstadoVacio, {
      props: { mensaje: 'Sin datos', icono: IconoDePrueba },
    });

    expect(vacio.find('.icono-de-prueba').exists()).toBe(true);
  });

  it('muestra el texto de apoyo solo si se entrega', () => {
    const sin = mount(BaseEstadoVacio, { props: { mensaje: 'Sin datos' } });
    const con = mount(BaseEstadoVacio, {
      props: { mensaje: 'Sin datos', descripcion: 'Elija un filtro para continuar.' },
    });

    expect(sin.find('.base-estado-vacio__descripcion').exists()).toBe(false);
    expect(con.find('.base-estado-vacio__descripcion').text()).toBe(
      'Elija un filtro para continuar.',
    );
  });

  it('no muestra botón si no hay texto de acción', () => {
    const vacio = mount(BaseEstadoVacio, { props: { mensaje: 'Sin datos' } });

    expect(vacio.find('button').exists()).toBe(false);
  });

  it('muestra el botón de acción y emite `accion` al pulsarlo', async () => {
    const vacio = mount(BaseEstadoVacio, {
      props: { mensaje: 'Sin datos', textoAccion: 'Crear curso' },
    });

    const boton = vacio.find('button');
    expect(boton.text()).toBe('Crear curso');

    await boton.trigger('click');
    expect(vacio.emitted('accion')).toHaveLength(1);
  });
});
