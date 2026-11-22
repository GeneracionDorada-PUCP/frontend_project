import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import TablaAreasCurriculares from '@/modules/estructura-escolar/components/TablaAreasCurriculares.vue';
import type { AreaCurricular } from '@/modules/estructura-escolar/types/AreaCurricular';

const mockAreas: AreaCurricular[] = [
  {
    id: 'uuid-1',
    nombre: 'Matemática',
    descripcion: 'Desarrollo de pensamiento lógico',
    vigencia: true,
  },
  {
    id: 'uuid-2',
    nombre: 'Educación Religiosa',
    descripcion: null,
    vigencia: false,
  },
  {
    id: 'uuid-3',
    nombre: 'Ciencia y Tecnología',
    descripcion: 'Indagación y método científico',
    vigencia: true,
  },
];

function montar(areas: AreaCurricular[] = mockAreas, ocupado = false) {
  return mount(TablaAreasCurriculares, {
    props: {
      areas,
      ocupado,
    },
  });
}

describe('TablaAreasCurriculares', () => {
  it('renderiza las filas con nombre, descripción y estado vigencia', () => {
    const wrapper = montar();

    expect(wrapper.text()).toContain('Matemática');
    expect(wrapper.text()).toContain('Educación Religiosa');
    expect(wrapper.text()).toContain('Ciencia y Tecnología');
    expect(wrapper.text()).toContain('Vigente');
    expect(wrapper.text()).toContain('No vigente');
  });

  it('filtra por término de búsqueda en tiempo real', async () => {
    const wrapper = montar();
    const inputBusqueda = wrapper.find('input[type="search"]');

    await inputBusqueda.setValue('Religiosa');

    expect(wrapper.text()).toContain('Educación Religiosa');
    expect(wrapper.text()).not.toContain('Matemática');
    expect(wrapper.text()).not.toContain('Ciencia y Tecnología');
  });

  it('filtra por estado de vigencia', async () => {
    const wrapper = montar();
    const selectVigencia = wrapper.find('#filtro-estado-select');

    await selectVigencia.setValue('NO_VIGENTES');

    expect(wrapper.text()).toContain('Educación Religiosa');
    expect(wrapper.text()).not.toContain('Matemática');
    expect(wrapper.text()).not.toContain('Ciencia y Tecnología');
  });

  it('al presionar Editar emite el evento con el área seleccionada', async () => {
    const wrapper = montar();
    const botonEditar = wrapper.findAll('.tabla__enlace').find((b) => b.text() === 'Editar');

    await botonEditar?.trigger('click');

    expect(wrapper.emitted('editar')?.[0]).toEqual([mockAreas[0]]);
  });

  it('al presionar Eliminar solicita confirmación previa al borrado lógico', async () => {
    const wrapper = montar();
    const botonEliminar = wrapper
      .findAll('.tabla__enlace--peligro')
      .find((b) => b.text() === 'Eliminar');

    await botonEliminar?.trigger('click');

    expect(wrapper.text()).toContain('¿Borrado lógico?');
    expect(wrapper.text()).toContain('Sí, eliminar');
    expect(wrapper.text()).toContain('Cancelar');

    // Confirmar eliminación
    const botonConfirmar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Sí, eliminar'));
    await botonConfirmar?.trigger('click');

    expect(wrapper.emitted('eliminar')?.[0]).toEqual([mockAreas[0]]);
  });

  it('permite cancelar la confirmación de eliminación', async () => {
    const wrapper = montar();
    const botonEliminar = wrapper
      .findAll('.tabla__enlace--peligro')
      .find((b) => b.text() === 'Eliminar');

    await botonEliminar?.trigger('click');
    expect(wrapper.text()).toContain('¿Borrado lógico?');

    const botonCancelar = wrapper.findAll('button').find((b) => b.text() === 'Cancelar');
    await botonCancelar?.trigger('click');

    expect(wrapper.text()).not.toContain('¿Borrado lógico?');
    expect(wrapper.emitted('eliminar')).toBeUndefined();
  });

  it('muestra estado vacío si no hay áreas registradas', () => {
    const wrapper = montar([]);
    expect(wrapper.text()).toContain(
      'No hay áreas curriculares registradas en la base de datos.',
    );
  });
});
