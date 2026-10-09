import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import BaseInput from '../BaseInput.vue';

describe('BaseInput', () => {
  it('asocia la etiqueta con el campo', () => {
    const input = mount(BaseInput, { props: { etiqueta: 'Correo' } });

    const idDelCampo = input.find('input').attributes('id');

    expect(input.find('label').attributes('for')).toBe(idDelCampo);
    expect(input.find('label').text()).toContain('Correo');
  });

  it('marca el campo como obligatorio con asterisco y atributo required', () => {
    const input = mount(BaseInput, { props: { etiqueta: 'Correo', obligatorio: true } });

    expect(input.find('.base-campo__asterisco').exists()).toBe(true);
    expect(input.find('input').attributes('required')).toBeDefined();
  });

  it('no muestra asterisco si no es obligatorio', () => {
    const input = mount(BaseInput, { props: { etiqueta: 'Correo' } });

    expect(input.find('.base-campo__asterisco').exists()).toBe(false);
  });

  it('no dibuja etiqueta cuando no se indica', () => {
    const input = mount(BaseInput);

    expect(input.find('label').exists()).toBe(false);
  });

  it('actualiza el v-model al escribir', async () => {
    const input = mount(BaseInput, {
      props: {
        modelValue: '',
        'onUpdate:modelValue': (valor: string | undefined) => input.setProps({ modelValue: valor }),
      },
    });

    await input.find('input').setValue('ana@colegio.pe');

    expect(input.props('modelValue')).toBe('ana@colegio.pe');
  });

  it('usa el tipo indicado, por ejemplo contraseña', () => {
    const input = mount(BaseInput, { props: { tipo: 'password' } });

    expect(input.find('input').attributes('type')).toBe('password');
  });

  it('ofrece un botón para mostrar y ocultar la contraseña', async () => {
    const input = mount(BaseInput, { props: { tipo: 'password', etiqueta: 'Contraseña' } });
    const boton = input.find('.base-input__ver');

    expect(boton.attributes('aria-label')).toBe('Mostrar contraseña');
    expect(boton.attributes('aria-pressed')).toBe('false');
    expect(input.find('input').attributes('type')).toBe('password');

    await boton.trigger('click');

    expect(boton.attributes('aria-label')).toBe('Ocultar contraseña');
    expect(boton.attributes('aria-pressed')).toBe('true');
    expect(input.find('input').attributes('type')).toBe('text');

    await boton.trigger('click');

    expect(input.find('input').attributes('type')).toBe('password');
  });

  it('no muestra el botón de ver contraseña en otros tipos de campo', () => {
    const input = mount(BaseInput, { props: { tipo: 'email' } });

    expect(input.find('.base-input__ver').exists()).toBe(false);
  });

  it('deshabilita el botón de ver contraseña junto con el campo', () => {
    const input = mount(BaseInput, { props: { tipo: 'password', deshabilitado: true } });

    expect(input.find('.base-input__ver').attributes('disabled')).toBeDefined();
  });

  it('muestra el error, marca el campo inválido y lo describe con el mensaje', () => {
    const input = mount(BaseInput, {
      props: { etiqueta: 'Correo', error: 'Ingrese un correo válido', ayuda: 'Ayuda' },
    });
    const campo = input.find('input');

    expect(input.text()).toContain('Ingrese un correo válido');
    expect(input.text()).not.toContain('Ayuda');
    expect(campo.attributes('aria-invalid')).toBe('true');
    expect(campo.attributes('aria-describedby')).toBe(`${campo.attributes('id')}-error`);
    expect(campo.classes()).toContain('base-input--error');
  });

  it('muestra la ayuda cuando no hay error', () => {
    const input = mount(BaseInput, { props: { ayuda: 'Use su correo institucional' } });
    const campo = input.find('input');

    expect(input.text()).toContain('Use su correo institucional');
    expect(campo.attributes('aria-invalid')).toBeUndefined();
    expect(campo.attributes('aria-describedby')).toBe(`${campo.attributes('id')}-ayuda`);
  });

  it('se deshabilita y pasa los atributos extra al input', () => {
    const input = mount(BaseInput, {
      props: { deshabilitado: true },
      attrs: { name: 'correo', autocomplete: 'username' },
    });
    const campo = input.find('input');

    expect(campo.attributes('disabled')).toBeDefined();
    expect(campo.attributes('name')).toBe('correo');
    expect(campo.attributes('autocomplete')).toBe('username');
  });
});
