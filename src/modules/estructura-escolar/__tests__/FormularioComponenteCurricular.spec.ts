import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FormularioComponenteCurricular from '@/modules/estructura-escolar/components/FormularioComponenteCurricular.vue';
import type { ComponenteCurricular } from '@/modules/estructura-escolar/types/ComponenteCurricular';

const grados = [
  { id: 'g1', nombre: '1.° de Secundaria', vigente: true },
  { id: 'g2', nombre: '2.° de Secundaria', vigente: true },
];
const areas = [{ id: 'ar1', nombre: 'Ciencia y Tecnología', vigencia: true }];

function montar(componente: ComponenteCurricular | null = null) {
  return mount(FormularioComponenteCurricular, { props: { grados, areas, componente } });
}

describe('FormularioComponenteCurricular (AC-H22)', () => {
  it('pide nombre, código interno y grados antes de guardar', async () => {
    const wrapper = montar();

    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('El nombre es obligatorio');
    expect(wrapper.text()).toContain('El código interno es obligatorio');
    expect(wrapper.text()).toContain('Seleccione al menos un grado');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('el área curricular es opcional: sin área envía null', async () => {
    const wrapper = montar();
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Tutoría');
    await codigo?.setValue('TUT-01');
    await wrapper.find('textarea').setValue('Acompañamiento y orientación estudiantil.');
    await wrapper.findAll('input[type="checkbox"]')[1]?.setValue(true); // 1.° de Secundaria

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Tutoría',
        codigo: 'TUT-01',
        descripcion: 'Acompañamiento y orientación estudiantil.',
        gradoIds: ['g1'],
        areaCurricularId: null,
      },
    ]);
  });

  it('"Todos los grados" marca todos los grados y se puede asociar un área', async () => {
    const wrapper = montar();
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Física');
    await codigo?.setValue('FIS');
    await wrapper.find('select').setValue('ar1');
    await wrapper.findAll('input[type="checkbox"]')[0]?.setValue(true);

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Física',
        codigo: 'FIS',
        descripcion: null,
        gradoIds: ['g1', 'g2'],
        areaCurricularId: 'ar1',
      },
    ]);
  });

  it('rechaza códigos con caracteres no permitidos', async () => {
    const wrapper = montar();
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Robótica');
    await codigo?.setValue('ROB 01!');
    await wrapper.findAll('input[type="checkbox"]')[1]?.setValue(true);

    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('Use solo letras, números');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('al editar carga los datos del componente y permite quitar el área', async () => {
    const wrapper = montar({
      id: 'c1',
      nombre: 'Robótica',
      codigo: 'ROB-01',
      descripcion: 'Introducción a robótica.',
      areaCurricularId: 'ar1',
      grados: [{ id: 'g1', nombre: '1.° de Secundaria' }],
      competencias: [],
    });
    expect(wrapper.text()).toContain('Editar componente curricular');

    await wrapper.find('select').setValue('');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Robótica',
        codigo: 'ROB-01',
        descripcion: 'Introducción a robótica.',
        gradoIds: ['g1'],
        areaCurricularId: null,
      },
    ]);
  });
});
