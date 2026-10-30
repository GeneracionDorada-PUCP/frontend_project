import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import TablaReporteAsistencia from '@/modules/asistencia/components/TablaReporteAsistencia.vue';
import type { ResumenAlumno } from '@/modules/asistencia/types/Asistencia';

function alumno(id: string): ResumenAlumno {
  return {
    matriculaId: id,
    nombres: `Nombre${id}`,
    apellidoPaterno: `Paterno${id}`,
    apellidoMaterno: null,
    dni: `1234567${id}`,
    presentes: 4,
    tardanzas: 0,
    inasistencias: 1,
    diasConRegistro: 5,
    porcentajeAsistencia: 80,
    incidencias: 1,
    justificadas: 0,
    inasistenciasJustificadas: 0,
    tardanzasJustificadas: 0,
  };
}

describe('TablaReporteAsistencia', () => {
  it('el título va fuera de la tabla y la tabla se nombra con él, para que no se encoja en una columna', () => {
    const wrapper = mount(TablaReporteAsistencia, { props: { alumnos: [alumno('1')] } });

    expect(wrapper.find('caption').exists()).toBe(false);
    const idTitulo = wrapper.find('table').attributes('aria-labelledby');
    expect(idTitulo).toBeTruthy();
    expect(wrapper.find(`#${idTitulo}`).text()).toBe('Resumen de asistencia por alumno');
  });

  it('cuenta los estudiantes en singular y en plural', () => {
    const uno = mount(TablaReporteAsistencia, { props: { alumnos: [alumno('1')] } });
    const dos = mount(TablaReporteAsistencia, { props: { alumnos: [alumno('1'), alumno('2')] } });

    expect(uno.text()).toContain('Mostrando 1 estudiante');
    expect(uno.text()).not.toContain('1 estudiantes');
    expect(dos.text()).toContain('Mostrando 2 estudiantes');
  });
});
