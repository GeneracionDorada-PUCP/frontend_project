import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import GrillaHorario from '@/modules/horarios/components/GrillaHorario.vue';

import { filaDePrueba, franjaDePrueba, recesoDePrueba, vistaDePrueba } from './horarioDePrueba';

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

  it('una clase que cruza el receso se dibuja en dos partes y el receso queda libre', () => {
    const grilla = mount(GrillaHorario, {
      props: {
        filas: [
          filaDePrueba(franjaDePrueba(1, '08:00', '08:45')),
          filaDePrueba(franjaDePrueba(2, '08:45', '09:30'), {
            MARTES: { tipo: 'INICIO', componenteId: 'mate', docenteId: 'd1', alto: 2 },
          }),
          recesoDePrueba,
          filaDePrueba(franjaDePrueba(3, '09:50', '10:35'), {
            MARTES: { tipo: 'CONTINUACION', componenteId: 'mate', docenteId: 'd1' },
          }),
        ],
        nombreCurso: () => 'Matemática',
        nombreDocente: () => 'Rosa Quispe',
        editable: true,
      },
    });

    const partes = grilla.findAll('.grilla__clase');

    expect(partes).toHaveLength(2);
    expect(partes[0]?.text()).toContain('Matemática');
    expect(partes[1]?.text()).toContain('Matemática');
    expect(partes[0]?.text()).toBe(partes[1]?.text());
    expect(partes[0]?.attributes('aria-label')).toContain('parte 1 de 2');
    expect(partes[1]?.attributes('aria-label')).toContain('parte 2 de 2');
    // La fila del receso (la 5ª línea de la grilla) no queda cubierta por ninguna parte.
    expect(partes[0]?.attributes('style')).toContain('grid-row: 3 / 4');
    expect(partes[1]?.attributes('style')).toContain('grid-row: 5 / 6');
  });

  it('elegir cualquiera de las dos partes selecciona la misma clase', async () => {
    const grilla = mount(GrillaHorario, {
      props: {
        filas: [
          filaDePrueba(franjaDePrueba(1, '08:00', '08:45'), {
            LUNES: { tipo: 'INICIO', componenteId: 'mate', docenteId: 'd1', alto: 2 },
          }),
          recesoDePrueba,
          filaDePrueba(franjaDePrueba(2, '09:50', '10:35'), {
            LUNES: { tipo: 'CONTINUACION', componenteId: 'mate', docenteId: 'd1' },
          }),
        ],
        nombreCurso: () => 'Matemática',
        nombreDocente: () => 'Rosa Quispe',
        editable: true,
        seleccion: { dia: 'LUNES', indiceFranja: 0 },
      },
    });

    const partes = grilla.findAll('.grilla__clase');
    expect(partes.every((p) => p.classes().includes('grilla__clase--seleccionada'))).toBe(true);

    await partes[1]?.trigger('click');
    expect(grilla.emitted('seleccionar')?.[0]).toEqual([{ dia: 'LUNES', indiceFranja: 0 }]);
  });

  it('marca la celda seleccionada', () => {
    const grilla = montar({ seleccion: { dia: 'LUNES', indiceFranja: 0 } });

    expect(grilla.find('.grilla__clase').classes()).toContain('grilla__clase--seleccionada');
    expect(grilla.find('.grilla__clase').attributes('aria-pressed')).toBe('true');
  });
});
