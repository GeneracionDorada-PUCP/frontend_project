import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import DrawerDetalleCompetenciaEstudiante from '../components/evaluaciones/DrawerDetalleCompetenciaEstudiante.vue';
import type { EstudianteConsolidacionCompetencia } from '../types/ConsolidacionCompetencias';

describe('DrawerDetalleCompetenciaEstudiante (AC-H11)', () => {
  const estudianteEmpateMock: EstudianteConsolidacionCompetencia = {
    matriculaId: 'm2',
    nombres: 'Gabriel Sebastián',
    apellidoPaterno: 'Saire',
    apellidoMaterno: 'Vargas',
    estudiante: 'Saire Vargas, Gabriel Sebastián',
    documento: '71234565',
    aportes: [
      {
        id: 'a1',
        entregableId: 'e1',
        entregableTitulo: 'Guía de laboratorio de óptica',
        esPadre: false,
        cursoNombre: 'Física',
        docenteNombre: 'Prof. Ana Salas',
        notaOriginal: 15.5,
        nivelLogro: 'A',
        estado: 'CALIFICADO',
        peso: 1,
      },
      {
        id: 'a2',
        entregableId: 'e2',
        entregableTitulo: 'Estudio de soluciones y solubilidad',
        esPadre: false,
        cursoNombre: 'Química',
        docenteNombre: 'Prof. Bruno Campos',
        notaOriginal: 13.0,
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
  };

  it('muestra la alerta de empate bimodal y los aportes en conflicto', () => {
    const wrapper = mount(DrawerDetalleCompetenciaEstudiante, {
      props: {
        abierto: true,
        estudiante: estudianteEmpateMock,
        competenciaNombre: 'Explica el mundo físico',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 2',
      },
    });

    expect(wrapper.text()).toContain('No existe una moda única para este estudiante');
    expect(wrapper.text()).toContain('Guía de laboratorio de óptica');
    expect(wrapper.text()).toContain('Estudio de soluciones y solubilidad');
    expect(wrapper.text()).toContain('Física');
    expect(wrapper.text()).toContain('Química');
  });

  it('exige justificación cuando hay empate antes de guardar', async () => {
    const wrapper = mount(DrawerDetalleCompetenciaEstudiante, {
      props: {
        abierto: true,
        estudiante: estudianteEmpateMock,
        competenciaNombre: 'Explica el mundo físico',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 2',
      },
    });

    // Seleccionamos nivel A
    const botonOpcionA = wrapper.findAll('.tarjeta-opc-nivel')[1]!;
    await botonOpcionA.trigger('click');

    // Intentamos guardar sin justificación
    const botonGuardar = wrapper.find('.drawer-panel__footer button.btn-primario, .drawer-panel__footer button:last-child');
    await botonGuardar.trigger('click');

    expect(wrapper.text()).toContain('obligatorio ingresar una justificación pedagógica');
    expect(wrapper.emitted('guardar')).toBeUndefined();

    // Llenamos la justificación
    const textarea = wrapper.find('textarea');
    await textarea.setValue('Se acordó en reunión colegiada dar prevalencia al logro de Física.');

    await botonGuardar.trigger('click');
    expect(wrapper.emitted('guardar')).toHaveLength(1);
    expect(wrapper.emitted('guardar')![0]![0]).toEqual({
      matriculaId: 'm2',
      nivel: 'A',
      observacion: 'Se acordó en reunión colegiada dar prevalencia al logro de Física.',
    });
  });

  it('muestra la condición de exonerada oficial y botón Entendido sin exigir nivel', async () => {
    const estudianteExoneradoMock: EstudianteConsolidacionCompetencia = {
      matriculaId: 'm3',
      nombres: 'Patricia',
      apellidoPaterno: 'Rosas',
      apellidoMaterno: '',
      estudiante: 'Rosas, Patricia',
      documento: '77665544',
      aportes: [
        {
          id: 'a3',
          entregableId: 'e3',
          entregableTitulo: 'Actividad Física',
          esPadre: false,
          cursoNombre: 'Educación Física',
          notaOriginal: null,
          nivelLogro: null,
          estado: 'EXONERADO',
          peso: 1,
        },
      ],
      modaSugerida: {
        nivel: null,
        esEmpate: false,
        nivelesEmpate: [],
        frecuencias: { AD: 0, A: 0, B: 0, C: 0 },
        totalVotos: 0,
        textoResumen: 'Exonerado sin nota',
      },
      nivelFinal: null,
      estadoValidacion: 'EXONERADO',
      esValidacionManual: false,
      observacion: '',
      ultimoDocente: null,
      fechaModificacion: null,
      bloqueadoPorPendiente: false,
    };

    const wrapper = mount(DrawerDetalleCompetenciaEstudiante, {
      props: {
        abierto: true,
        estudiante: estudianteExoneradoMock,
        competenciaNombre: 'Se desenvuelve de manera autónoma',
        competenciaCodigo: 'C1',
        periodoNombre: 'Bimestre 1',
      },
    });

    expect(wrapper.text()).toContain('Estudiante Exonerada Oficialmente');
    expect(wrapper.text()).toContain('Exonerado sin nota');
    expect(wrapper.find('.selector-tarjetas-nivel').exists()).toBe(false);

    const botonEntendido = wrapper.find('.drawer-panel__footer button');
    expect(botonEntendido.text()).toBe('Entendido');
    await botonEntendido.trigger('click');
    expect(wrapper.emitted('update:abierto')?.[0]).toEqual([false]);
  });
});

