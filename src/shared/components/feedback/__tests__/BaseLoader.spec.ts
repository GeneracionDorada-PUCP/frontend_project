import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BaseLoader from '../BaseLoader.vue';

describe('BaseLoader', () => {
  it('muestra «Cargando información...» si no se indica otro texto', () => {
    expect(mount(BaseLoader).text()).toBe('Cargando información...');
  });

  it('muestra el texto que se le indica', () => {
    const vista = mount(BaseLoader, { props: { texto: 'Cargando datos de su perfil...' } });

    expect(vista.text()).toBe('Cargando datos de su perfil...');
  });

  it('avisa a los lectores de pantalla sin interrumpir y oculta el ícono giratorio', () => {
    const vista = mount(BaseLoader);

    expect(vista.attributes('role')).toBe('status');
    expect(vista.attributes('aria-live')).toBe('polite');
    expect(vista.get('svg').attributes('aria-hidden')).toBe('true');
  });

  it('por omisión es el tamaño normal, la tarjeta con el ícono y el texto debajo', () => {
    const vista = mount(BaseLoader);

    expect(vista.classes()).toContain('base-loader--normal');
    expect(vista.classes()).not.toContain('base-loader--grande');
  });

  it('el tamaño grande es la columna sin cuadro, para modales y para el interior de una tarjeta', () => {
    const vista = mount(BaseLoader, { props: { tamano: 'grande' } });

    expect(vista.classes()).toContain('base-loader--grande');
    expect(vista.classes()).not.toContain('base-loader--normal');
  });

  it('el tamaño compacto es una fila de poca altura, para avisar la carga con el contenido a la vista', () => {
    const vista = mount(BaseLoader, { props: { tamano: 'compacto', texto: 'Cargando…' } });

    expect(vista.classes()).toContain('base-loader--compacto');
    expect(vista.classes()).not.toContain('base-loader--normal');
    expect(vista.text()).toBe('Cargando…');
  });
});
