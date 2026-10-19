import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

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

  it('muestra la insignia de estado de una opción en la lista, no en el control cerrado', async () => {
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
    expect(wrapper.find('[role="combobox"]').text()).toBe('Matemática');

    await wrapper.find('[role="combobox"]').trigger('click');
    const opciones = wrapper.findAll('[role="option"]');

    expect(opciones[0]?.find('.base-badge-estado').text()).toBe('Borrador');
    expect(opciones[1]?.find('.base-badge-estado').exists()).toBe(false);
    expect(opciones[0]?.find('.base-select__texto-opcion').text()).toBe('Matemática');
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
});
