import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import BaseModalConfirmacion from '../BaseModalConfirmacion.vue';

const montados: ReturnType<typeof mount>[] = [];

function montar(props: Record<string, unknown> = {}) {
  const wrapper = mount(BaseModalConfirmacion, {
    props: {
      modelValue: true,
      titulo: 'Eliminar curso',
      mensaje: 'Esta acción no se puede deshacer.',
      ...props,
    },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}

function botones(): HTMLButtonElement[] {
  return Array.from(document.body.querySelectorAll<HTMLButtonElement>('.base-modal__pie button'));
}

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('BaseModalConfirmacion', () => {
  it('muestra el título y el mensaje', () => {
    montar();

    expect(document.body.textContent).toContain('Eliminar curso');
    expect(document.body.textContent).toContain('Esta acción no se puede deshacer.');
  });

  it('usa Confirmar y Cancelar como textos por defecto, o los recibidos', () => {
    montar();
    expect(botones().map((b) => b.textContent?.trim())).toEqual(['Cancelar', 'Confirmar']);

    montar({ textoConfirmar: 'Eliminar', textoCancelar: 'Volver' });
    const ultimos = botones().slice(-2);
    expect(ultimos.map((b) => b.textContent?.trim())).toEqual(['Volver', 'Eliminar']);
  });

  it('es un diálogo de alerta y enfoca Cancelar al abrirse', async () => {
    montar();
    await nextTick();

    expect(document.body.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(document.activeElement).toBe(botones()[0]);
  });

  it('emite `confirmar` y se cierra al confirmar', () => {
    const wrapper = montar();

    botones()[1]!.click();

    expect(wrapper.emitted('confirmar')).toHaveLength(1);
    expect(wrapper.emitted('cancelar')).toBeUndefined();
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
  });

  it('emite `cancelar` al pulsar Cancelar', () => {
    const wrapper = montar();

    botones()[0]!.click();

    expect(wrapper.emitted('cancelar')).toHaveLength(1);
    expect(wrapper.emitted('confirmar')).toBeUndefined();
  });

  it('descartarla con Escape cuenta como cancelar', async () => {
    const wrapper = montar();
    await nextTick();

    document.body
      .querySelector('[role="alertdialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(wrapper.emitted('cancelar')).toHaveLength(1);
  });

  it('crítica: Escape no la descarta', async () => {
    const wrapper = montar({ critica: true });
    await nextTick();

    document.body
      .querySelector('[role="alertdialog"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(wrapper.emitted('cancelar')).toBeUndefined();
  });

  it('el botón de confirmar es rojo solo cuando es de peligro', () => {
    montar({ peligro: true });
    expect(botones()[1]!.classList).toContain('base-boton--eliminar');

    montar();
    expect(botones().slice(-1)[0]!.classList).toContain('base-boton--primario');
  });
});
