import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BaseAlerta from '../BaseAlerta.vue';

describe('BaseAlerta', () => {
  it('muestra el contenido del slot', () => {
    const alerta = mount(BaseAlerta, { slots: { default: 'Se guardó correctamente.' } });

    expect(alerta.text()).toContain('Se guardó correctamente.');
  });

  it('muestra el título cuando se indica', () => {
    const alerta = mount(BaseAlerta, { props: { titulo: 'Atención' } });

    expect(alerta.find('.base-alerta__titulo').text()).toBe('Atención');
  });

  it('no dibuja título si no se indica', () => {
    const alerta = mount(BaseAlerta);

    expect(alerta.find('.base-alerta__titulo').exists()).toBe(false);
  });

  it('es informativa por defecto', () => {
    const alerta = mount(BaseAlerta);

    expect(alerta.classes()).toContain('base-alerta--info');
    expect(alerta.attributes('role')).toBe('status');
  });

  it.each([
    ['exito', 'status'],
    ['info', 'status'],
    ['advertencia', 'alert'],
    ['error', 'alert'],
  ] as const)('el tipo %s usa el rol %s y su clase', (tipo, rol) => {
    const alerta = mount(BaseAlerta, { props: { tipo } });

    expect(alerta.classes()).toContain(`base-alerta--${tipo}`);
    expect(alerta.attributes('role')).toBe(rol);
  });

  it('siempre muestra un icono para no depender solo del color', () => {
    const alerta = mount(BaseAlerta, { props: { tipo: 'error' } });

    expect(alerta.find('.base-alerta__icono').exists()).toBe(true);
  });

  it('no muestra el botón de cerrar por defecto', () => {
    const alerta = mount(BaseAlerta);

    expect(alerta.find('.base-alerta__cerrar').exists()).toBe(false);
  });

  it('emite cerrar al pulsar el botón cuando es cerrable', async () => {
    const alerta = mount(BaseAlerta, { props: { cerrable: true } });
    const boton = alerta.find('.base-alerta__cerrar');

    expect(boton.attributes('aria-label')).toBe('Cerrar mensaje');

    await boton.trigger('click');

    expect(alerta.emitted('cerrar')).toHaveLength(1);
  });
});
