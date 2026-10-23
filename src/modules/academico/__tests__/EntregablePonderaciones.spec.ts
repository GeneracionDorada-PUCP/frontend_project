import { mount } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import type { Entregable } from '../types/Entregable';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
  HTMLDialogElement.prototype.close = vi.fn<() => void>();
});
const desmontar: Array<() => void> = [];
afterEach(() => desmontar.splice(0).forEach((fn) => fn()));

function montar(periodoActivo = true) {
  const entregables: Entregable[] = ['Investigación', 'Exposición'].map((nombre, i) => ({
    id: String(i),
    asignacionCursoId: 'A',
    periodoAcademicoId: 'periodo',
    entregablePadreId: null,
    nombre,
    descripcion: 'Indicaciones',
    fechaLimite: null,
    peso: 1,
    estado: 'HABILITADO',
  }));
  const wrapper = mount(EntregablePonderaciones, {
    props: {
      entregables,
      cursoNombre: 'Biología A',
      periodoNombre: 'IV Bimestre',
      periodoActivo,
      guardando: false,
      mensajeError: null,
    },
  });
  desmontar.push(() => wrapper.unmount());
  return { wrapper, entregables };
}

describe('EntregablePonderaciones', () => {
  it('calcula la suma, la fórmula y porcentajes derivados sin alterar los originales', async () => {
    const { wrapper, entregables } = montar();
    await wrapper.findAll('input')[0]!.setValue('2');
    await wrapper.findAll('input')[1]!.setValue('3');
    expect(wrapper.get('.resumen').text()).toContain('Suma de pesos: 5');
    expect(wrapper.get('.formula').text()).toBe('(2 × N1 + 3 × N2) / 5');
    expect(wrapper.text()).toContain('40.00 %');
    expect(wrapper.text()).toContain('60.00 %');
    expect(entregables.map((e) => e.peso)).toEqual([1, 1]);
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancelar')!
      .trigger('click');
    expect(wrapper.emitted('cancelar')).toHaveLength(1);
    expect(wrapper.emitted('confirmar')).toBeUndefined();
    expect(entregables.map((e) => e.peso)).toEqual([1, 1]);
  });

  it('requiere confirmación y permite volver a editar conservando el borrador', async () => {
    const { wrapper } = montar();
    await wrapper.findAll('input')[0]!.setValue('4');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('confirmar')).toBeUndefined();
    expect(wrapper.text()).toContain('puede afectar los resultados de evaluación');
    expect(
      wrapper.findAll('input').every((input) => input.attributes('disabled') !== undefined),
    ).toBe(true);
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Volver a editar')!
      .trigger('click');
    expect((wrapper.findAll('input')[0]!.element as HTMLInputElement).value).toBe('4');
    await wrapper.get('form').trigger('submit');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('confirmar')).toEqual([
      [
        [
          { entregableId: '0', peso: 4 },
          { entregableId: '1', peso: 1 },
        ],
      ],
    ]);
  });

  for (const valor of ['', '-1', '101']) {
    it(`no permite guardar el peso inválido «${valor}»`, async () => {
      const { wrapper } = montar();
      await wrapper.findAll('input')[0]!.setValue(valor);
      await wrapper.get('form').trigger('submit');
      await wrapper.get('form').trigger('submit');
      expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
      expect(wrapper.emitted('confirmar')).toBeUndefined();
      expect(wrapper.text()).toContain('Ingresa un número de 0 a 100.');
    });
  }

  it('admite cero y decimales y evita dividir por cero en la vista previa', async () => {
    const { wrapper } = montar();
    await wrapper.findAll('input')[0]!.setValue('0');
    await wrapper.findAll('input')[1]!.setValue('0');
    expect(wrapper.get('.formula').text()).toContain('La suma de pesos de los entregables es 0');
    expect(wrapper.text()).not.toContain('NaN');
    await wrapper.findAll('input')[1]!.setValue('1.5');
    await wrapper.get('form').trigger('submit');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('confirmar')).toEqual([
      [
        [
          { entregableId: '0', peso: 0 },
          { entregableId: '1', peso: 1.5 },
        ],
      ],
    ]);
  });

  it('bloquea un periodo cerrado y conserva Cancelar', async () => {
    const { wrapper } = montar(false);
    expect(
      wrapper.findAll('input').every((input) => input.attributes('disabled') !== undefined),
    ).toBe(true);
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('confirmar')).toBeUndefined();
    expect(wrapper.text()).toContain('El periodo está cerrado');
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancelar')!
      .trigger('click');
    expect(wrapper.emitted('cancelar')).toHaveLength(1);
  });

  it('bloquea el cierre y envíos repetidos mientras se guarda y muestra errores', async () => {
    const { wrapper } = montar();
    await wrapper.findAll('input')[0]!.setValue('2');
    await wrapper.get('form').trigger('submit');
    await wrapper.setProps({ guardando: true });
    await wrapper.get('dialog').trigger('cancel');
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('cancelar')).toBeUndefined();
    expect(wrapper.emitted('confirmar')).toBeUndefined();
    await wrapper.setProps({ guardando: false, mensajeError: 'No se pudo guardar' });
    expect(wrapper.text()).toContain('No se pudo guardar');
  });
});
