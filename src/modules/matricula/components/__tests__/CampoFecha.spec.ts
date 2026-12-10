import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import CampoFecha from '../CampoFecha.vue';

function montar(valor = ''): VueWrapper {
  return mount(CampoFecha, {
    props: {
      id: 'fecha',
      etiqueta: 'Fecha de nacimiento',
      modelValue: valor,
      'onUpdate:modelValue': (nuevo: string) => {
        void wrapper.setProps({ modelValue: nuevo });
      },
    },
    attachTo: document.body,
  });
}
let wrapper: VueWrapper;

const casillas = (w: VueWrapper) => w.findAll('input[type="text"]');
function ultimoValor(w: VueWrapper): string | undefined {
  const eventos = w.emitted('update:modelValue') ?? [];
  return (eventos[eventos.length - 1] as [string] | undefined)?.[0];
}

describe('CampoFecha', () => {
  it('muestra siempre día / mes / año con sus barras, en ese orden', () => {
    wrapper = montar();
    const [dia, mes, anio] = casillas(wrapper);
    expect(dia!.attributes('placeholder')).toBe('dd');
    expect(mes!.attributes('placeholder')).toBe('mm');
    expect(anio!.attributes('placeholder')).toBe('aaaa');
    expect(wrapper.findAll('.campo-fecha__barra')).toHaveLength(2);
    wrapper.unmount();
  });

  it('muestra una fecha recibida como AAAA-MM-DD en día, mes y año', () => {
    wrapper = montar('1985-05-12');
    expect(casillas(wrapper).map((c) => (c.element as HTMLInputElement).value)).toEqual([
      '12',
      '05',
      '1985',
    ]);
    wrapper.unmount();
  });

  it('al completar las tres casillas entrega la fecha como AAAA-MM-DD', async () => {
    wrapper = montar();
    const [dia, mes, anio] = casillas(wrapper);
    await dia!.setValue('07');
    expect(document.activeElement).toBe(mes!.element);
    await mes!.setValue('3');
    expect(document.activeElement).toBe(anio!.element);
    await anio!.setValue('2012');
    expect(ultimoValor(wrapper)).toBe('2012-03-07');
    wrapper.unmount();
  });

  it('acepta pegar la fecha completa en la casilla del día', async () => {
    wrapper = montar();
    await casillas(wrapper)[0]!.setValue('12/05/1985');
    expect(ultimoValor(wrapper)).toBe('1985-05-12');
    wrapper.unmount();
  });

  it('una fecha que no existe queda vacía para que el formulario la marque', async () => {
    wrapper = montar();
    await casillas(wrapper)[0]!.setValue('31/02/1985');
    expect(ultimoValor(wrapper) ?? '').toBe('');
    wrapper.unmount();
  });
});
