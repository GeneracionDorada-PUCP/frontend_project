import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import BaseSelect from '../BaseSelect.vue';
import type { OpcionSelect } from '../tipos';

const opciones: OpcionSelect[] = [
  { valor: 1, etiqueta: 'Matemática' },
  { valor: 2, etiqueta: 'Comunicación' },
  { valor: 3, etiqueta: 'Historia', deshabilitado: true },
  { valor: 4, etiqueta: 'Ciencia y Tecnología' },
];

const muchasOpciones: OpcionSelect[] = [
  { valor: 'a', etiqueta: 'Año escolar' },
  ...Array.from({ length: 9 }, (_, i) => ({ valor: `o${i}`, etiqueta: `Opción ${i}` })),
];

const montados: ReturnType<typeof mount>[] = [];

function montar(props: Record<string, unknown> = {}) {
  const wrapper = mount(BaseSelect, {
    props: { opciones, etiqueta: 'Curso', ...props },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}

afterEach(() => {
  montados.splice(0).forEach((w) => w.unmount());
});

describe('BaseSelect', () => {
  it('muestra la etiqueta y el placeholder cuando no hay valor', () => {
    const wrapper = montar({ placeholder: 'Elige un curso' });

    expect(wrapper.find('label').text()).toBe('Curso');
    expect(wrapper.find('[role="combobox"]').text()).toBe('Elige un curso');
  });

  it('muestra la etiqueta de la opción seleccionada', () => {
    const wrapper = montar({ modelValue: 2 });

    expect(wrapper.find('[role="combobox"]').text()).toBe('Comunicación');
  });

  it('está cerrado al inicio y se anuncia con aria', () => {
    const wrapper = montar();
    const control = wrapper.find('[role="combobox"]');

    expect(control.attributes('aria-expanded')).toBe('false');
    expect(control.attributes('aria-haspopup')).toBe('listbox');
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });

  it('abre la lista al hacer clic y lista todas las opciones', async () => {
    const wrapper = montar();

    await wrapper.find('[role="combobox"]').trigger('click');

    expect(wrapper.find('[role="combobox"]').attributes('aria-expanded')).toBe('true');
    expect(wrapper.findAll('[role="option"]')).toHaveLength(4);
  });

  it('selecciona una opción, emite el valor y cierra la lista', async () => {
    const wrapper = montar();

    await wrapper.find('[role="combobox"]').trigger('click');
    await wrapper.findAll('[role="option"]')[1]!.trigger('click');

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([2]);
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });

  it('marca como seleccionada la opción actual', async () => {
    const wrapper = montar({ modelValue: 4 });

    await wrapper.find('[role="combobox"]').trigger('click');

    const seleccionadas = wrapper
      .findAll('[role="option"]')
      .filter((o) => o.attributes('aria-selected') === 'true');
    expect(seleccionadas).toHaveLength(1);
    expect(seleccionadas[0]!.text()).toContain('Ciencia y Tecnología');
  });

  it('no permite elegir una opción deshabilitada', async () => {
    const wrapper = montar();

    await wrapper.find('[role="combobox"]').trigger('click');
    await wrapper.findAll('[role="option"]')[2]!.trigger('click');

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true);
  });

  it('no se abre cuando está deshabilitado', async () => {
    const wrapper = montar({ deshabilitado: true });

    await wrapper.find('[role="combobox"]').trigger('click');

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });

  it('se navega con el teclado y Enter elige la opción activa', async () => {
    const wrapper = montar();
    const control = wrapper.find('[role="combobox"]');

    await control.trigger('keydown', { key: 'ArrowDown' });
    await control.trigger('keydown', { key: 'ArrowDown' });
    await control.trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([2]);
  });

  it('la navegación por teclado salta las opciones deshabilitadas', async () => {
    const wrapper = montar({ modelValue: 2 });
    const control = wrapper.find('[role="combobox"]');

    await control.trigger('keydown', { key: 'ArrowDown' });
    await control.trigger('keydown', { key: 'ArrowDown' });
    await control.trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([4]);
  });

  it('Inicio y Fin llevan a la primera y última opción habilitada', async () => {
    const wrapper = montar({ modelValue: 2 });
    const control = wrapper.find('[role="combobox"]');

    await control.trigger('keydown', { key: 'ArrowDown' });
    await control.trigger('keydown', { key: 'End' });
    await control.trigger('keydown', { key: 'Enter' });

    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([4]);
  });

  it('Escape cierra la lista sin propagarse y devuelve el foco al control', async () => {
    const wrapper = montar();
    const control = wrapper.find('[role="combobox"]');
    let llegoAlPadre = false;
    document.body.addEventListener('keydown', () => (llegoAlPadre = true), { once: true });

    await control.trigger('click');
    await control.trigger('keydown', { key: 'Escape' });

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
    expect(document.activeElement).toBe(control.element);
    expect(llegoAlPadre).toBe(false);
  });

  it('cierra la lista al hacer clic fuera', async () => {
    const wrapper = montar();

    await wrapper.find('[role="combobox"]').trigger('click');
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });

  it('no muestra buscador con pocas opciones', async () => {
    const wrapper = montar();

    await wrapper.find('[role="combobox"]').trigger('click');

    expect(wrapper.find('input[type="search"]').exists()).toBe(false);
  });

  describe('teclas de la lista', () => {
    /** Envía una tecla al control y dice si la página evitó su comportamiento por defecto. */
    function presionar(control: Element, key: string): boolean {
      const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      control.dispatchEvent(evento);
      return evento.defaultPrevented;
    }

    it('las flechas abren la lista cerrada, sin mover la opción activa de inmediato', async () => {
      for (const tecla of ['ArrowDown', 'ArrowUp']) {
        const wrapper = montar();
        const control = wrapper.find('[role="combobox"]');

        expect(presionar(control.element, tecla)).toBe(true);
        await wrapper.vm.$nextTick();

        expect(wrapper.find('[role="listbox"]').exists()).toBe(true);
      }
    });

    it('la barra espaciadora elige la opción activa cuando no hay buscador', async () => {
      const wrapper = montar();
      const control = wrapper.find('[role="combobox"]');

      await control.trigger('keydown', { key: 'ArrowDown' });
      await control.trigger('keydown', { key: 'ArrowDown' });
      expect(presionar(control.element, ' ')).toBe(true);

      expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([2]);
    });

    it('con buscador, el espacio, Inicio y Fin quedan para el texto', async () => {
      const wrapper = montar({ opciones: muchasOpciones });
      const control = wrapper.find('[role="combobox"]');
      await control.trigger('click');

      for (const tecla of [' ', 'Home', 'End']) {
        expect(presionar(control.element, tecla)).toBe(false);
      }
      expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('Tab cierra la lista sin quitarle el foco al siguiente elemento', async () => {
      const wrapper = montar();
      const control = wrapper.find('[role="combobox"]');
      await control.trigger('click');
      const otro = document.createElement('input');
      document.body.appendChild(otro);
      otro.focus();

      await control.trigger('keydown', { key: 'Tab' });

      expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
      expect(document.activeElement).toBe(otro);
      otro.remove();
    });

    it('con la lista cerrada, Enter, Espacio, Escape, Inicio y Fin no hacen nada', async () => {
      const wrapper = montar();
      const control = wrapper.find('[role="combobox"]');

      for (const tecla of ['Enter', ' ', 'Escape', 'Home', 'End']) {
        expect(presionar(control.element, tecla)).toBe(false);
      }
      expect(wrapper.emitted('update:modelValue')).toBeUndefined();
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
    });
  });

  it('muestra un buscador con más de 8 opciones y filtra sin tildes ni mayúsculas', async () => {
    const wrapper = montar({ opciones: muchasOpciones });

    await wrapper.find('[role="combobox"]').trigger('click');
    const buscador = wrapper.find('input[type="search"]');
    expect(buscador.exists()).toBe(true);

    await buscador.setValue('ANO');

    const visibles = wrapper.findAll('[role="option"]');
    expect(visibles).toHaveLength(1);
    expect(visibles[0]!.text()).toBe('Año escolar');
  });

  it('avisa cuando la búsqueda no encuentra nada', async () => {
    const wrapper = montar({ opciones: muchasOpciones });

    await wrapper.find('[role="combobox"]').trigger('click');
    await wrapper.find('input[type="search"]').setValue('zzz');

    expect(wrapper.findAll('[role="option"]')).toHaveLength(0);
    expect(wrapper.text()).toContain('Sin resultados');
  });

  it('muestra el error y lo asocia al control', () => {
    const wrapper = montar({ error: 'Seleccione un curso' });
    const control = wrapper.find('[role="combobox"]');

    expect(wrapper.text()).toContain('Seleccione un curso');
    expect(control.attributes('aria-invalid')).toBe('true');
    expect(control.attributes('aria-describedby')).toBe(`${control.attributes('id')}-error`);
  });

  it('mientras carga muestra un indicador, queda ocupado y no se abre', async () => {
    const wrapper = montar({ cargando: true });
    const control = wrapper.find('[role="combobox"]');

    expect(control.attributes('aria-busy')).toBe('true');
    expect(control.attributes('disabled')).toBeDefined();
    expect(wrapper.find('.base-select__giro').exists()).toBe(true);

    await control.trigger('click');
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });

  it('si empieza a cargar con la lista abierta, se cierra', async () => {
    const wrapper = montar();
    await wrapper.find('[role="combobox"]').trigger('click');
    expect(wrapper.find('[role="listbox"]').exists()).toBe(true);

    await wrapper.setProps({ cargando: true });

    expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
  });

  it('sin cargar no muestra el indicador ni queda ocupado', () => {
    const wrapper = montar();

    expect(wrapper.find('.base-select__giro').exists()).toBe(false);
    expect(wrapper.find('[role="combobox"]').attributes('aria-busy')).toBeUndefined();
  });

  it('muestra la insignia de estado de una opción en la lista', async () => {
    const wrapper = montar({
      modelValue: 1,
      opciones: [
        {
          valor: 1,
          etiqueta: 'Matemática',
          insignia: { estado: 'pendiente', etiqueta: 'Borrador' },
        },
        { valor: 2, etiqueta: 'Comunicación' },
      ],
    });
    await wrapper.find('[role="combobox"]').trigger('click');
    const opciones = wrapper.findAll('[role="option"]');

    expect(opciones[0]?.find('.base-badge-estado').text()).toBe('Borrador');
    expect(opciones[1]?.find('.base-badge-estado').exists()).toBe(false);
    expect(opciones[0]?.find('.base-select__texto-opcion').text()).toBe('Matemática');
  });

  it('la opción elegida muestra su insignia también en el control cerrado', () => {
    const wrapper = montar({
      modelValue: 1,
      opciones: [
        {
          valor: 1,
          etiqueta: 'Matemática',
          insignia: { estado: 'pendiente', etiqueta: 'Borrador' },
        },
      ],
    });

    const control = wrapper.find('[role="combobox"]');
    expect(control.find('.base-select__texto').text()).toBe('Matemática');
    expect(control.find('.base-badge-estado').text()).toBe('Borrador');
  });

  it('el control cerrado no muestra insignia si la opción elegida no la tiene o no hay elegida', () => {
    const sinInsignia = montar({
      modelValue: 2,
      opciones: [
        { valor: 1, etiqueta: 'Matemática', insignia: { estado: 'activo' } },
        { valor: 2, etiqueta: 'Comunicación' },
      ],
    });
    const sinElegir = montar({
      modelValue: null,
      opciones: [{ valor: 1, etiqueta: 'Matemática', insignia: { estado: 'activo' } }],
    });

    expect(sinInsignia.find('[role="combobox"] .base-badge-estado').exists()).toBe(false);
    expect(sinElegir.find('[role="combobox"] .base-badge-estado').exists()).toBe(false);
  });

  it('una opción con insignia y seleccionada muestra ambas', async () => {
    const wrapper = montar({
      modelValue: 1,
      opciones: [{ valor: 1, etiqueta: 'Matemática', insignia: { estado: 'activo' } }],
    });

    await wrapper.find('[role="combobox"]').trigger('click');
    const opcion = wrapper.find('[role="option"]');

    expect(opcion.find('.base-badge-estado').text()).toBe('Activo');
    expect(opcion.find('.base-select__marca').exists()).toBe(true);
  });

  it('marca el campo como obligatorio', () => {
    const wrapper = montar({ obligatorio: true });

    expect(wrapper.find('[role="combobox"]').attributes('aria-required')).toBe('true');
  });

  describe('ubicación de la lista', () => {
    const ALTURA_PANEL = 300;
    const ALTURA_LISTA = 250;
    const alturaOriginal = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
    const ventanaOriginal = window.innerHeight;

    /** Simula una ventana de `ventana` px y un selector que ocupa de `arriba` a `abajo`. */
    function simular(ventana: number, arriba: number, abajo: number): void {
      Object.defineProperty(window, 'innerHeight', { value: ventana, configurable: true });
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get(this: HTMLElement) {
          if (this.classList.contains('base-select__panel')) {
            return ALTURA_PANEL;
          }
          return this.classList.contains('base-select__lista') ? ALTURA_LISTA : 0;
        },
      });
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        const esControl = this.getAttribute('role') === 'combobox';
        return { top: esControl ? arriba : 0, bottom: esControl ? abajo : 0 } as DOMRect;
      });
    }

    afterEach(() => {
      vi.restoreAllMocks();
      Object.defineProperty(window, 'innerHeight', {
        value: ventanaOriginal,
        configurable: true,
      });
      if (alturaOriginal) {
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', alturaOriginal);
      }
    });

    async function abrirLista() {
      const wrapper = montar();
      await wrapper.find('[role="combobox"]').trigger('click');
      return wrapper;
    }

    it('se abre hacia abajo y sin límite de alto cuando cabe', async () => {
      simular(900, 100, 140);

      const wrapper = await abrirLista();

      expect(wrapper.find('.base-select__panel--arriba').exists()).toBe(false);
      expect(wrapper.find('.base-select__lista').attributes('style')).toBeUndefined();
    });

    it('se abre hacia arriba cuando abajo no cabe y arriba hay más lugar', async () => {
      simular(800, 600, 640);

      const wrapper = await abrirLista();

      expect(wrapper.find('.base-select__panel--arriba').exists()).toBe(true);
    });

    it('al abrirse hacia arriba limita el alto a lo que hay encima si tampoco cabe ahí', async () => {
      simular(300, 200, 240);

      const wrapper = await abrirLista();

      // Encima quedan 188 px; el panel necesita 50 px fijos además de las opciones.
      expect(wrapper.find('.base-select__panel--arriba').exists()).toBe(true);
      expect(wrapper.find('.base-select__lista').attributes('style')).toContain(
        'max-height: 138px',
      );
    });

    it('se queda abajo y limita su alto cuando arriba hay menos lugar que abajo', async () => {
      simular(400, 100, 140);

      const wrapper = await abrirLista();

      // Abajo quedan 248 px, y el panel necesita 50 px fijos además de las opciones.
      expect(wrapper.find('.base-select__panel--arriba').exists()).toBe(false);
      expect(wrapper.find('.base-select__lista').attributes('style')).toContain(
        'max-height: 198px',
      );
    });

    it('nunca deja la lista con menos de un alto mínimo', async () => {
      simular(200, 90, 130);

      const wrapper = await abrirLista();

      expect(wrapper.find('.base-select__lista').attributes('style')).toContain(
        'max-height: 120px',
      );
    });

    it('al abrirla de nuevo recalcula la ubicación', async () => {
      simular(800, 600, 640);
      const wrapper = await abrirLista();
      expect(wrapper.find('.base-select__panel--arriba').exists()).toBe(true);
      await wrapper.find('[role="combobox"]').trigger('click');

      simular(900, 100, 140);
      await wrapper.find('[role="combobox"]').trigger('click');

      expect(wrapper.find('.base-select__panel--arriba').exists()).toBe(false);
    });
  });
});
