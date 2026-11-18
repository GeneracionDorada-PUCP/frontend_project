import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import FormularioEspacio from '@/modules/estructura-escolar/components/FormularioEspacio.vue';
import type { Espacio } from '@/modules/estructura-escolar/types/Espacio';

const ESPACIO: Espacio = {
  id: 'e1',
  nombre: 'Sala de música',
  tipo: 'SALA_DE_MUSICA',
  descripcion: 'Taller por turnos',
  capacidad: 25,
  activo: true,
};

const montados: VueWrapper[] = [];
function montar(props: Record<string, unknown> = {}) {
  const wrapper = mount(FormularioEspacio, {
    props: { espacio: null, guardando: false, ...props },
    global: { stubs: { teleport: true } },
    attachTo: document.body,
  });
  montados.push(wrapper);
  return wrapper;
}
afterEach(() => montados.splice(0).forEach((w) => w.unmount()));

async function elegirTipo(wrapper: VueWrapper, etiqueta: string) {
  await wrapper.get('[role="combobox"]').trigger('click');
  await wrapper
    .findAll('[role="option"]')
    .find((o) => o.text() === etiqueta)!
    .trigger('click');
}

describe('FormularioEspacio', () => {
  it('al agregar empieza vacío y titula «Agregar espacio»', () => {
    const wrapper = montar();

    expect(wrapper.text()).toContain('Agregar espacio');
    expect((wrapper.get('#espacio-nombre').element as HTMLInputElement).value).toBe('');
    expect((wrapper.get('#espacio-capacidad').element as HTMLInputElement).value).toBe('');
  });

  it('al editar precarga los datos y titula «Editar espacio»', () => {
    const wrapper = montar({ espacio: ESPACIO });

    expect(wrapper.text()).toContain('Editar espacio');
    expect((wrapper.get('#espacio-nombre').element as HTMLInputElement).value).toBe(
      'Sala de música',
    );
    expect((wrapper.get('#espacio-capacidad').element as HTMLInputElement).value).toBe('25');
    expect((wrapper.get('#espacio-descripcion').element as HTMLTextAreaElement).value).toBe(
      'Taller por turnos',
    );
    expect(wrapper.get('[role="combobox"]').text()).toContain('Sala de música');
  });

  it('no envía nada si faltan datos y dice qué corregir, en «usted»', async () => {
    const wrapper = montar();

    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('guardar')).toBeUndefined();
    expect(wrapper.text()).toContain('El nombre debe tener entre 2 y 100 caracteres.');
    expect(wrapper.text()).toContain('Seleccione el tipo de espacio.');
    expect(wrapper.text()).toContain('Ingrese un número entero de 1 a 500.');
  });

  it.each(['0', '501', '1.5', '-3'])('rechaza la capacidad %s', async (capacidad) => {
    const wrapper = montar({ espacio: ESPACIO });
    await wrapper.get('#espacio-capacidad').setValue(capacidad);

    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('guardar')).toBeUndefined();
    expect(wrapper.text()).toContain('Ingrese un número entero de 1 a 500.');
  });

  it('rechaza una descripción de más de 500 caracteres', async () => {
    const wrapper = montar({ espacio: ESPACIO });
    await wrapper.get('#espacio-descripcion').setValue('x'.repeat(501));

    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('guardar')).toBeUndefined();
    expect(wrapper.text()).toContain('La descripción no puede pasar de 500 caracteres.');
  });

  it('envía los datos recortados y una descripción en blanco como null', async () => {
    const wrapper = montar();
    await wrapper.get('#espacio-nombre').setValue('  Auditorio ');
    await elegirTipo(wrapper, 'Auditorio');
    await wrapper.get('#espacio-capacidad').setValue('150');
    await wrapper.get('#espacio-descripcion').setValue('   ');

    await wrapper.get('form').trigger('submit');

    expect(wrapper.emitted('guardar')).toEqual([
      [{ nombre: 'Auditorio', tipo: 'AUDITORIO', descripcion: null, capacidad: 150 }],
    ]);
  });

  it('muestra bajo cada campo los errores que devolvió el servidor y un mensaje general', () => {
    const wrapper = montar({
      espacio: ESPACIO,
      errores: {
        nombre: 'Ya existe un espacio con ese nombre.',
        capacidad: 'La capacidad no puede ser menor que el aforo de 1.° A (30).',
      },
      mensajeError: 'No se pudo guardar.',
    });

    expect(wrapper.text()).toContain('Ya existe un espacio con ese nombre.');
    expect(wrapper.text()).toContain('La capacidad no puede ser menor que el aforo de 1.° A (30).');
    expect(wrapper.text()).toContain('No se pudo guardar.');
  });

  it('el error del servidor de un campo desaparece apenas se corrige ese campo', async () => {
    const wrapper = montar({
      espacio: ESPACIO,
      errores: {
        nombre: 'Ya existe un espacio con ese nombre.',
        capacidad: 'Capacidad insuficiente.',
      },
    });
    expect(wrapper.text()).toContain('Ya existe un espacio con ese nombre.');

    await wrapper.get('#espacio-nombre').setValue('Otra sala');

    expect(wrapper.text()).not.toContain('Ya existe un espacio con ese nombre.');
    expect(wrapper.text()).toContain('Capacidad insuficiente.');

    await wrapper.get('#espacio-capacidad').setValue('40');
    expect(wrapper.text()).not.toContain('Capacidad insuficiente.');
  });

  it('un error nuevo del servidor vuelve a mostrarse aunque el campo ya se hubiera corregido', async () => {
    const wrapper = montar({
      espacio: ESPACIO,
      errores: { nombre: 'Ya existe un espacio con ese nombre.' },
    });
    await wrapper.get('#espacio-nombre').setValue('Otra sala');

    await wrapper.setProps({ errores: { nombre: 'Ya existe un espacio con ese nombre.' } });

    expect(wrapper.text()).toContain('Ya existe un espacio con ese nombre.');
  });

  it('mientras guarda no se puede cancelar ni reenviar', async () => {
    const wrapper = montar({ espacio: ESPACIO, guardando: true });

    await wrapper.get('form').trigger('submit');
    const cancelar = wrapper.findAll('button').find((b) => b.text() === 'Cancelar')!;

    expect(wrapper.emitted('guardar')).toBeUndefined();
    expect(cancelar.attributes('disabled')).toBeDefined();
  });

  it('Cancelar pide cerrar', async () => {
    const wrapper = montar();

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancelar')!
      .trigger('click');

    expect(wrapper.emitted('cerrar')).toHaveLength(1);
  });
});
