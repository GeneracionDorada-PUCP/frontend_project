import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import BaseDrawer from '@/modules/horarios/components/BaseDrawer.vue';

const montados: ReturnType<typeof mount>[] = [];
let botonQueAbre: HTMLButtonElement;

// El panel se dibuja en el body (Teleport), por eso se consulta `document`.
function montar(props: Record<string, unknown> = {}) {
  const wrapper = mount(BaseDrawer, {
    props: { modelValue: true, titulo: 'Editar bloque', ...props },
    slots: {
      default: '<button class="uno">Uno</button><button class="dos">Dos</button>',
      pie: '<button class="guardar">Guardar</button>',
    },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}

function panel(): HTMLElement {
  return document.body.querySelector<HTMLElement>('[role="dialog"]')!;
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
  document.body.appendChild(botonQueAbre);
  botonQueAbre.focus();
});

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
  document.body.innerHTML = '';
  document.body.style.overflow = '';
});

describe('BaseDrawer', () => {
  it('no dibuja nada mientras está cerrado', () => {
    montar({ modelValue: false });

    expect(panel()).toBeNull();
  });

  it('muestra título, subtítulo, cuerpo y pie como un diálogo modal', () => {
    montar({ subtitulo: 'Lunes 08:00 – 09:30' });

    expect(panel().getAttribute('aria-modal')).toBe('true');
    expect(panel().querySelector('h2')?.textContent).toBe('Editar bloque');
    expect(panel().getAttribute('aria-labelledby')).toBe(panel().querySelector('h2')?.id);
    expect(panel().textContent).toContain('Lunes 08:00 – 09:30');
    expect(panel().querySelector('.uno')).not.toBeNull();
    expect(panel().querySelector('.drawer__pie .guardar')).not.toBeNull();
  });

  it('no dibuja el pie ni el subtítulo si no se entregan', () => {
    const wrapper = mount(BaseDrawer, {
      props: { modelValue: true, titulo: 'Sin pie' },
      attachTo: document.body,
    });
    montados.push(wrapper);

    expect(document.body.querySelector('.drawer__pie')).toBeNull();
    expect(document.body.querySelector('.drawer__subtitulo')).toBeNull();
  });

  it('se cierra con Escape, con la X y con un clic en el fondo, y avisa con `cerrar`', async () => {
    const wrapper = montar();
    await nextTick();

    teclear(panel(), 'Escape');
    document.body.querySelector<HTMLButtonElement>('.drawer__cerrar')!.click();
    document.body
      .querySelector('.drawer__fondo')!
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(wrapper.emitted('cerrar')).toHaveLength(3);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
  });

  it('un clic dentro del panel no lo cierra', () => {
    const wrapper = montar();

    panel().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

    expect(wrapper.emitted('cerrar')).toBeUndefined();
  });

  it('bloquea el scroll de la página y lo libera al cerrarse', async () => {
    const wrapper = montar();
    expect(document.body.style.overflow).toBe('hidden');

    await wrapper.setProps({ modelValue: false });

    expect(document.body.style.overflow).toBe('');
  });

  it('lleva el foco adentro y lo devuelve a quien lo abrió', async () => {
    const wrapper = montar();
    await nextTick();
    expect(panel().contains(document.activeElement)).toBe(true);

    await wrapper.setProps({ modelValue: false });

    expect(document.activeElement).toBe(botonQueAbre);
  });

  it('mantiene el foco dentro: Tab en el último vuelve al primero', async () => {
    montar();
    await nextTick();
    panel().querySelector<HTMLElement>('.guardar')!.focus();

    const evento = teclear(panel().querySelector('.guardar')!, 'Tab');

    expect(evento.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(panel().querySelector('.drawer__cerrar'));
  });
});
