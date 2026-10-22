import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';

import BaseBoton from '../BaseBoton.vue';

const IconoDePrueba = defineComponent({
  render: () => h('svg', { class: 'icono-de-prueba' }),
});

describe('BaseBoton', () => {
  it('muestra el texto recibido en el slot', () => {
    const boton = mount(BaseBoton, { slots: { default: 'Guardar' } });

    expect(boton.text()).toBe('Guardar');
  });

  it('es un botón primario de tipo button por defecto', () => {
    const boton = mount(BaseBoton);

    expect(boton.classes()).toContain('base-boton--primario');
    expect(boton.attributes('type')).toBe('button');
  });

  it('aplica la variante indicada', () => {
    const boton = mount(BaseBoton, { props: { variante: 'eliminar' } });

    expect(boton.classes()).toContain('base-boton--eliminar');
  });

  it('ofrece una variante cancelar', () => {
    const boton = mount(BaseBoton, { props: { variante: 'cancelar' } });

    expect(boton.classes()).toContain('base-boton--cancelar');
  });

  it('ocupa todo el ancho cuando es de tipo bloque', () => {
    const boton = mount(BaseBoton, { props: { bloque: true } });

    expect(boton.classes()).toContain('base-boton--bloque');
  });

  it('permite tipo submit', () => {
    const boton = mount(BaseBoton, { props: { tipo: 'submit' } });

    expect(boton.attributes('type')).toBe('submit');
  });

  it('emite click al pulsarlo', async () => {
    const boton = mount(BaseBoton);

    await boton.trigger('click');

    expect(boton.emitted('click')).toHaveLength(1);
  });

  it('no emite click cuando está deshabilitado', async () => {
    const boton = mount(BaseBoton, { props: { deshabilitado: true } });

    await boton.trigger('click');

    expect(boton.attributes('disabled')).toBeDefined();
    expect(boton.emitted('click')).toBeUndefined();
  });

  it('se deshabilita y se marca como ocupado mientras carga', () => {
    const boton = mount(BaseBoton, { props: { cargando: true, icono: IconoDePrueba } });

    expect(boton.attributes('disabled')).toBeDefined();
    expect(boton.attributes('aria-busy')).toBe('true');
    expect(boton.find('.base-boton__giro').exists()).toBe(true);
    expect(boton.find('.icono-de-prueba').exists()).toBe(false);
  });

  it('muestra el icono recibido y lo ubica a la derecha si se pide', () => {
    const boton = mount(BaseBoton, {
      props: { icono: IconoDePrueba, posicionIcono: 'derecha' },
    });

    expect(boton.find('.icono-de-prueba').exists()).toBe(true);
    expect(boton.classes()).toContain('base-boton--icono-derecha');
  });
});
