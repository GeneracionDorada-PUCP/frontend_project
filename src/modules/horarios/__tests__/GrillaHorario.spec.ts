import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import GrillaHorario from '@/modules/horarios/components/GrillaHorario.vue';

import { vistaDePrueba } from './horarioDePrueba';

const filas = vistaDePrueba().matriz?.filas ?? [];

function montar(props: Record<string, unknown> = {}) {
  return mount(GrillaHorario, {
    props: {
      filas,
      nombreCurso: (id: string) => (id === 'mate' ? 'Matemática' : 'Curso'),
      nombreDocente: () => 'Rosa Quispe',
      editable: true,
      ...props,
    },
  });
}

describe('GrillaHorario', () => {
  it('muestra los cinco días, las horas y el receso', () => {
    const grilla = montar();

    expect(grilla.findAll('.grilla__dia').map((d) => d.text())).toEqual([
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
    ]);
    expect(grilla.findAll('.grilla__hora')).toHaveLength(3);
    expect(grilla.find('.grilla__receso').text()).toBe('Receso 09:30 – 09:50');
  });

  it('dibuja la clase una sola vez, con curso y docente, aunque dure dos horas', () => {
    const clases = montar().findAll('.grilla__clase');

    expect(clases).toHaveLength(1);
    expect(clases[0]?.text()).toContain('Matemática');
    expect(clases[0]?.text()).toContain('Rosa Quispe');
    expect(clases[0]?.attributes('aria-label')).toBe('Lunes: Matemática, Rosa Quispe, 2 h');
  });

  it('la clase ocupa las filas de sus dos horas', () => {
    const clase = montar().find('.grilla__clase');

    expect(clase.attributes('style')).toContain('grid-row: 2 / 4');
    expect(clase.attributes('style')).toContain('grid-column: 2');
  });

  it('las franjas libres son botones cuando se puede editar', () => {
    const libres = montar().findAll('.grilla__libre');

    // 3 franjas x 5 días = 15 celdas, menos las 2 que cubre la clase del lunes.
    expect(libres).toHaveLength(13);
    expect(libres[0]?.element.tagName).toBe('BUTTON');
    expect(libres[0]?.attributes('aria-label')).toContain('franja libre');
  });

  it('sin permiso de edición las franjas libres no son botones', () => {
    const grilla = montar({ editable: false });

    expect(grilla.findAll('button.grilla__libre')).toHaveLength(0);
    expect(grilla.findAll('.grilla__libre--inactiva')).toHaveLength(13);
  });

  it('elegir una franja libre emite el día y la posición de la franja', async () => {
    const grilla = montar();
    // La primera celda libre en orden de dibujo es la del martes a las 08:00.
    await grilla.findAll('button.grilla__libre')[0]?.trigger('click');

    expect(grilla.emitted('seleccionar')?.[0]).toEqual([{ dia: 'MARTES', indiceFranja: 0 }]);
  });

  it('elegir una clase emite el día y la franja donde empieza', async () => {
    const grilla = montar({ editable: false });

    await grilla.find('.grilla__clase').trigger('click');

    expect(grilla.emitted('seleccionar')?.[0]).toEqual([{ dia: 'LUNES', indiceFranja: 0 }]);
  });

  it('marca la celda seleccionada', () => {
    const grilla = montar({ seleccion: { dia: 'LUNES', indiceFranja: 0 } });

    expect(grilla.find('.grilla__clase').classes()).toContain('grilla__clase--seleccionada');
    expect(grilla.find('.grilla__clase').attributes('aria-pressed')).toBe('true');
  });
});
