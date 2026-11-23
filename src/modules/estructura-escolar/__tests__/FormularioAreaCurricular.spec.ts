import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FormularioAreaCurricular from '@/modules/estructura-escolar/components/FormularioAreaCurricular.vue';
import type { AreaCurricular } from '@/modules/estructura-escolar/types/AreaCurricular';

function montar(area: AreaCurricular | null = null, guardando = false) {
  return mount(FormularioAreaCurricular, {
    props: {
      area,
      guardando,
    },
  });
}

describe('FormularioAreaCurricular', () => {
  it('valida que el nombre sea obligatorio antes de emitir guardar', async () => {
    const wrapper = montar();

    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('El nombre del área curricular es obligatorio.');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('valida que el nombre no supere los 100 caracteres', async () => {
    const wrapper = montar();
    const inputNombre = wrapper.find('input[type="text"]');

    await inputNombre.setValue('A'.repeat(101));
    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('El nombre no puede superar los 100 caracteres.');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('emite guardar con los datos del formulario al registrar', async () => {
    const wrapper = montar();
    const inputNombre = wrapper.find('input[type="text"]');
    const textarea = wrapper.find('textarea');

    await inputNombre.setValue('Desarrollo Personal, Ciudadanía y Cívica');
    await textarea.setValue('Fortalecimiento de la identidad personal y convivencia democrática.');

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Desarrollo Personal, Ciudadanía y Cívica',
        descripcion: 'Fortalecimiento de la identidad personal y convivencia democrática.',
        vigencia: true,
      },
    ]);
  });

  it('al recibir un área por prop entra en modo edición y prellena los campos', async () => {
    const areaEdicion: AreaCurricular = {
      id: 'uuid-1',
      nombre: 'Ciencias Sociales',
      descripcion: 'Comprensión de procesos históricos y geográficos.',
      vigencia: false,
    };

    const wrapper = montar(areaEdicion);

    expect(wrapper.text()).toContain('Editar área curricular');
    expect(wrapper.text()).toContain('Actualizar área curricular');
    expect(wrapper.find<HTMLInputElement>('input[type="text"]').element.value).toBe(
      'Ciencias Sociales',
    );
    expect(wrapper.find<HTMLTextAreaElement>('textarea').element.value).toBe(
      'Comprensión de procesos históricos y geográficos.',
    );
  });

  it('en modo edición el botón Cancelar emite cancelarEdicion', async () => {
    const areaEdicion: AreaCurricular = {
      id: 'uuid-1',
      nombre: 'Ciencias Sociales',
      vigencia: true,
    };

    const wrapper = montar(areaEdicion);
    const botonCancelar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Cancelar edición'));

    expect(botonCancelar?.exists()).toBe(true);
    await botonCancelar?.trigger('click');

    expect(wrapper.emitted('cancelarEdicion')).toBeTruthy();
  });

  it('el botón Limpiar resetea los campos en modo registro', async () => {
    const wrapper = montar();
    const inputNombre = wrapper.find('input[type="text"]');
    await inputNombre.setValue('Tutoría');

    const botonLimpiar = wrapper.findAll('button').find((b) => b.text().includes('Limpiar'));
    await botonLimpiar?.trigger('click');

    expect(wrapper.find<HTMLInputElement>('input[type="text"]').element.value).toBe('');
  });
});
