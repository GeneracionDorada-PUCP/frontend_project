import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import FormularioComponenteCurricular from '@/modules/estructura-escolar/components/FormularioComponenteCurricular.vue';
import type { ComponenteCurricular } from '@/modules/estructura-escolar/types/ComponenteCurricular';

const areas = [{ id: 'ar1', nombre: 'Ciencia y Tecnología', vigencia: true }];

const grados = [
  { id: 'g1', nombre: '1.º de Secundaria', vigente: true },
  { id: 'g2', nombre: '2.º de Secundaria', vigente: true },
];

function montar(
  componente: ComponenteCurricular | null = null,
  componentes: ComponenteCurricular[] = [],
) {
  return mount(FormularioComponenteCurricular, { props: { areas, grados, componente, componentes } });
}

async function seleccionarGrado(wrapper: ReturnType<typeof montar>) {
  await wrapper.get('input[role="combobox"]').trigger('focus');
  await wrapper.findAll('[role="option"]').find((opcion) => opcion.text() === '1.º de Secundaria')?.trigger('mousedown');
}

describe('FormularioComponenteCurricular (AC-H22)', () => {
  it('pide nombre, código interno y horas semanales antes de guardar', async () => {
    const wrapper = montar();

    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('El nombre es obligatorio');
    expect(wrapper.text()).toContain('El código interno es obligatorio');
    expect(wrapper.text()).toContain('Las horas semanales son obligatorias');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('el área curricular es opcional: sin área envía null', async () => {
    const wrapper = montar();
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Tutoría');
    await codigo?.setValue('TUT-01');
    await wrapper.find('input[type="number"]').setValue('2');
    await wrapper.find('textarea').setValue('Acompañamiento y orientación estudiantil.');
    await seleccionarGrado(wrapper);

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Tutoría',
        codigo: 'TUT-01',
        gradoIds: ['g1'],
        descripcion: 'Acompañamiento y orientación estudiantil.',
        horasSemanas: 2,
        areaCurricularId: null,
      },
    ]);
    expect(wrapper.find('input[type="text"]').element).toHaveProperty('value', 'Tutoría');
    expect(wrapper.find('input[type="number"]').element).toHaveProperty('value', '2');
  });

  it('permite asociar un área y registrar horas semanales', async () => {
    const wrapper = montar();
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Física');
    await codigo?.setValue('FIS');
    await wrapper.find('select').setValue('ar1');
    await wrapper.find('input[type="number"]').setValue('4');
    await seleccionarGrado(wrapper);

    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Física',
        codigo: 'FIS',
        gradoIds: ['g1'],
        descripcion: null,
        horasSemanas: 4,
        areaCurricularId: 'ar1',
      },
    ]);
  });

  it('rechaza códigos con caracteres no permitidos', async () => {
    const wrapper = montar();
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Robótica');
    await codigo?.setValue('ROB 01!');
    await wrapper.find('input[type="number"]').setValue('3');

    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('Use solo letras, números');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('avisa al escribir un código existente y no envía el formulario', async () => {
    const wrapper = montar(null, [
      {
        id: 'existente',
        nombre: 'Robótica',
        codigo: 'ROB-01',
        horasSemanas: 4,
        grados: [],
        competencias: [],
      },
    ]);
    const [nombre, codigo] = wrapper.findAll('input[type="text"], input:not([type])');
    await nombre?.setValue('Robótica avanzada');
    await codigo?.setValue('rob-01');

    expect(wrapper.text()).toContain('Este código interno ya está registrado');
    await wrapper.find('input[type="number"]').setValue('3');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('guardar')).toBeUndefined();
  });

  it('al editar carga los datos del componente y permite quitar el área', async () => {
    const wrapper = montar({
      id: 'c1',
      nombre: 'Robótica',
      codigo: 'ROB-01',
      horasSemanas: 4,
      descripcion: 'Introducción a robótica.',
      areaCurricularId: 'ar1',
      grados: [{ id: 'g1', nombre: '1.º de Secundaria' }],
      competencias: [],
    });
    expect(wrapper.text()).toContain('Editar componente curricular');

    await wrapper.find('select').setValue('');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('guardar')?.[0]).toEqual([
      {
        nombre: 'Robótica',
        codigo: 'ROB-01',
        gradoIds: ['g1'],
        descripcion: 'Introducción a robótica.',
        horasSemanas: 4,
        areaCurricularId: null,
      },
    ]);
  });
});
