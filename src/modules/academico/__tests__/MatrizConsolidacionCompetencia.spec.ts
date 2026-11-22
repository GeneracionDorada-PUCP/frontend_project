import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MatrizConsolidacionCompetencia from '../components/evaluaciones/MatrizConsolidacionCompetencia.vue';
import type { EstudianteConsolidacionCompetencia } from '../types/ConsolidacionCompetencias';

describe('MatrizConsolidacionCompetencia (AC-H11)', () => {
  const estudiantesMock: EstudianteConsolidacionCompetencia[] = [
    {
      matriculaId: 'm1',
      nombres: 'Matias Rodrigo',
      apellidoPaterno: 'Álvarez',
      apellidoMaterno: 'Morales',
      estudiante: 'Álvarez Morales, Matias Rodrigo',
      documento: '71234561',
      aportes: [
        {
          id: 'a1',
          entregableId: 'e1',
          entregableTitulo: 'Proyecto P',
          esPadre: true,
          cursoNombre: 'Física',
          notaOriginal: 17.7,
          nivelLogro: 'A',
          estado: 'CALIFICADO',
          peso: 1,
        },
        {
          id: 'a2',
          entregableId: 'e2',
          entregableTitulo: 'Laboratorio L',
          esPadre: false,
          cursoNombre: 'Química',
          notaOriginal: 12.5,
          nivelLogro: 'B',
          estado: 'CALIFICADO',
          peso: 1,
        },
        {
          id: 'a3',
          entregableId: 'e3',
          entregableTitulo: 'Evaluación E',
          esPadre: false,
          cursoNombre: 'Biología',
          notaOriginal: 16.0,
          nivelLogro: 'A',
          estado: 'CALIFICADO',
          peso: 1,
        },
      ],
      modaSugerida: {
        nivel: 'A',
        esEmpate: false,
        nivelesEmpate: [],
        frecuencias: { AD: 0, A: 2, B: 1, C: 0 },
        totalVotos: 3,
        textoResumen: 'A (2 de 3)',
      },
      nivelFinal: 'A',
      estadoValidacion: 'VALIDADO',
      esValidacionManual: true,
      observacion: 'Consenso técnico regular',
      ultimoDocente: 'Prof. Ana Salas',
      fechaModificacion: 'Ayer 16:45',
      bloqueadoPorPendiente: false,
    },
    {
      matriculaId: 'm2',
      nombres: 'Gabriel Sebastián',
      apellidoPaterno: 'Saire',
      apellidoMaterno: 'Vargas',
      estudiante: 'Saire Vargas, Gabriel Sebastián',
      documento: '71234565',
      aportes: [
        {
          id: 'a4',
          entregableId: 'e4',
          entregableTitulo: 'Examen 1',
          esPadre: false,
          cursoNombre: 'Física',
          notaOriginal: 16.0,
          nivelLogro: 'A',
          estado: 'CALIFICADO',
          peso: 1,
        },
        {
          id: 'a5',
          entregableId: 'e5',
          entregableTitulo: 'Examen 2',
          esPadre: false,
          cursoNombre: 'Química',
          notaOriginal: 13.5,
          nivelLogro: 'B',
          estado: 'CALIFICADO',
          peso: 1,
        },
      ],
      modaSugerida: {
        nivel: null,
        esEmpate: true,
        nivelesEmpate: ['A', 'B'],
        frecuencias: { AD: 0, A: 1, B: 1, C: 0 },
        totalVotos: 2,
        textoResumen: 'Empate (A:B)',
      },
      nivelFinal: null,
      estadoValidacion: 'EMPATE_CRITICO',
      esValidacionManual: false,
      observacion: '',
      ultimoDocente: null,
      fechaModificacion: null,
      bloqueadoPorPendiente: false,
    },
  ];

  it('renderiza la matriz de estudiantes con aportes por curso y moda sugerida', () => {
    const wrapper = mount(MatrizConsolidacionCompetencia, {
      props: {
        competenciaNombre: 'Explica el mundo físico',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 2',
        cursosAportantes: ['Física', 'Química', 'Biología'],
        estudiantes: estudiantesMock,
      },
    });

    expect(wrapper.text()).toContain('Explica el mundo físico');
    expect(wrapper.text()).toContain('Álvarez Morales, Matias Rodrigo');
    expect(wrapper.text()).toContain('Saire Vargas, Gabriel Sebastián');
    expect(wrapper.text()).toContain('A (2 de 3)');
    expect(wrapper.text()).toContain('Sin moda (Empate)');
  });

  it('permite filtrar estudiantes por empates críticos', async () => {
    const wrapper = mount(MatrizConsolidacionCompetencia, {
      props: {
        competenciaNombre: 'Explica el mundo físico',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 2',
        cursosAportantes: ['Física', 'Química', 'Biología'],
        estudiantes: estudiantesMock,
      },
    });

    const botonFiltroEmpates = wrapper.find('.matriz-comp__filtro-btn--empate');
    await botonFiltroEmpates.trigger('click');

    const filas = wrapper.findAll('.matriz-comp__fila');
    expect(filas).toHaveLength(1);
    expect(filas[0]!.text()).toContain('Saire Vargas, Gabriel Sebastián');
  });

  it('emite abrirDetalle al pulsar Ver detalle o Resolver empate', async () => {
    const wrapper = mount(MatrizConsolidacionCompetencia, {
      props: {
        competenciaNombre: 'Explica el mundo físico',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 2',
        cursosAportantes: ['Física', 'Química', 'Biología'],
        estudiantes: estudiantesMock,
      },
    });

    const botonDetalle = wrapper.find('.matriz-comp__col-acciones button');
    await botonDetalle.trigger('click');

    expect(wrapper.emitted('abrirDetalle')).toHaveLength(1);
    expect(wrapper.emitted('abrirDetalle')![0]![0]).toEqual(estudiantesMock[0]);
  });

  it('emite volver al presionar el botón de retorno', async () => {
    const wrapper = mount(MatrizConsolidacionCompetencia, {
      props: {
        competenciaNombre: 'Explica el mundo físico',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 2',
        cursosAportantes: ['Física', 'Química', 'Biología'],
        estudiantes: estudiantesMock,
      },
    });

    const botonVolver = wrapper.get('.matriz-comp__btn-volver');
    await botonVolver.trigger('click');

    expect(wrapper.emitted('volver')).toHaveLength(1);
  });
});
