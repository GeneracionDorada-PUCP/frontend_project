import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import BaseModal from '../BaseModal.vue';

const montados: ReturnType<typeof mount>[] = [];
let botonQueAbre: HTMLButtonElement;

// El modal se dibuja en el body (Teleport), por eso se consulta `document`.
function montar(props: Record<string, unknown> = {}) {
  const wrapper = mount(BaseModal, {
    props: { modelValue: true, titulo: 'Editar curso', ...props },
    slots: {
      default: '<button class="uno">Uno</button><button class="dos">Dos</button>',
      pie: '<button class="guardar">Guardar</button>',
    },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}

function dialogo(): HTMLElement {
  return document.body.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]')!;
}

function teclear(elemento: Element, key: string, opciones: KeyboardEventInit = {}): KeyboardEvent {
  const evento = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...opciones,
  });
  elemento.dispatchEvent(evento);
  return evento;
}

beforeEach(() => {
  botonQueAbre = document.createElement('button');
  botonQueAbre.textContent = 'Abrir';
  document.body.appendChild(botonQueAbre);
  botonQueAbre.focus();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('BaseModal', () => {
  it('no dibuja nada mientras está cerrado', () => {
    montar({ modelValue: false });

    expect(dialogo()).toBeNull();
  });

  it('muestra título, cuerpo y pie con la semántica de un diálogo modal', () => {
    montar();
    const d = dialogo();

    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(d.querySelector('h2')?.textContent).toBe('Editar curso');
    expect(d.getAttribute('aria-labelledby')).toBe(d.querySelector('h2')?.id);
    expect(d.querySelector('.uno')).not.toBeNull();
    expect(d.querySelector('.guardar')).not.toBeNull();
  });

  it('no dibuja el pie si no hay contenido para él', () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true, titulo: 'Sin pie' },
      attachTo: document.body,
    });
    montados.push(wrapper);

    expect(document.body.querySelector('.base-modal__pie')).toBeNull();
  });

  it('lleva el foco al primer elemento enfocable al abrirse', async () => {
    montar();
    await nextTick();

    expect(document.activeElement).toBe(dialogo().querySelector('.base-modal__cerrar'));
  });

  it('prefiere el elemento marcado con data-autofocus', async () => {
    const wrapper = mount(BaseModal, {
      props: { modelValue: true, titulo: 'Con foco' },
      slots: { default: '<input class="a"><input class="b" data-autofocus>' },
      attachTo: document.body,
    });
    montados.push(wrapper);
    await nextTick();

    expect(document.activeElement).toBe(dialogo().querySelector('.b'));
  });

  it('devuelve el foco al botón que lo abrió cuando se cierra', async () => {
    const wrapper = montar();
    await nextTick();
    expect(document.activeElement).not.toBe(botonQueAbre);

    await wrapper.setProps({ modelValue: false });

    expect(document.activeElement).toBe(botonQueAbre);
  });

  it('mantiene el foco dentro: Tab en el último vuelve al primero', async () => {
    montar();
    await nextTick();
    const d = dialogo();
    d.querySelector<HTMLElement>('.guardar')!.focus();

    const evento = teclear(d.querySelector('.guardar')!, 'Tab');

    expect(evento.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(d.querySelector('.base-modal__cerrar'));
  });

  it('mantiene el foco dentro: Shift+Tab en el primero va al último', async () => {
    montar();
    await nextTick();
    const d = dialogo();

    const evento = teclear(document.activeElement!, 'Tab', { shiftKey: true });

    expect(evento.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(d.querySelector('.guardar'));
  });

  it('se cierra con Escape y avisa con `cerrar`', async () => {
    const wrapper = montar();
    await nextTick();

    teclear(dialogo(), 'Escape');

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });

  it('se cierra con la X y con un clic en el fondo', async () => {
    const wrapper = montar();

    document.body.querySelector<HTMLButtonElement>('.base-modal__cerrar')!.click();
    document.body
      .querySelector('.base-modal__fondo')!
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(wrapper.emitted('cerrar')).toHaveLength(2);
  });

  it('un clic dentro del diálogo no lo cierra', () => {
    const wrapper = montar();

    dialogo().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('persistente: ignora Escape y el fondo, y no ofrece la X', async () => {
    const wrapper = montar({ persistente: true });
    await nextTick();

    teclear(dialogo(), 'Escape');
    document.body
      .querySelector('.base-modal__fondo')!
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(wrapper.emitted('cerrar')).toBeUndefined();
    expect(document.body.querySelector('.base-modal__cerrar')).toBeNull();
  });

  it('bloquea el scroll de la página mientras está abierto y lo libera al cerrar', async () => {
    const wrapper = montar();
    expect(document.body.style.overflow).toBe('hidden');

    await wrapper.setProps({ modelValue: false });

    expect(document.body.style.overflow).toBe('');
  });

  it('con dos modales abiertos, libera el scroll solo al cerrar el último', async () => {
    const primero = montar();
    const segundo = montar();

    await segundo.setProps({ modelValue: false });
    expect(document.body.style.overflow).toBe('hidden');

    await primero.setProps({ modelValue: false });
    expect(document.body.style.overflow).toBe('');
  });

  it('libera el scroll y el foco si se desmonta estando abierto', async () => {
    const wrapper = montar();
    await nextTick();

    wrapper.unmount();
    montados.splice(0);

    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(botonQueAbre);
  });
});
