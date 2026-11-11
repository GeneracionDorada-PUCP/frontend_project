import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ConsolidacionCompetenciasColegiada from '../components/evaluaciones/ConsolidacionCompetenciasColegiada.vue';
import type { CoberturaCurso, ResumenCursoNotas } from '../types/EvaluacionesNotas';

vi.mock('../services/consolidacionNotasService', () => ({
  consolidacionNotasService: {
    previsualizar: vi.fn().mockResolvedValue({
      asignacionCursoId: 'asig-1',
      curso: 'Ciencia y Tecnología',
      periodoAcademicoId: 'per-1',
      periodoAcademico: 'Bimestre 2',
      completo: true,
      origen: 'CALCULADO',
      observaciones: [],
      resultados: [],
    }),
    guardar: vi.fn().mockResolvedValue({
      asignacionCursoId: 'asig-1',
      curso: 'Ciencia y Tecnología',
      periodoAcademicoId: 'per-1',
      periodoAcademico: 'Bimestre 2',
      completo: true,
      origen: 'PERSISTIDO',
      observaciones: [],
      resultados: [],
    }),
  },
}));

describe('ConsolidacionCompetenciasColegiada (AC-H11)', () => {
  const cursoMock: ResumenCursoNotas = {
    asignacionCursoId: 'asig-1',
    curso: 'Ciencia y Tecnología',
    areaCurricular: 'Ciencia y Tecnología',
    docente: 'Prof. Ana Salas',
    grado: '4to de Secundaria',
    seccion: 'A',
    anioEscolarId: 'anio-1',
    anio: 2026,
    periodoAcademicoId: 'per-1',
    periodoOrden: 2,
    periodoEstado: 'ABIERTO',
    estudiantes: 6,
    entregablesHoja: 5,
    entregablesBorrador: 0,
    entregablesCompletos: 5,
    estudiantesCompletos: 6,
    registrosCalificados: 30,
    registrosExigidos: 30,
    exonerados: 0,
    porcentaje: 100,
    estadoFinalizacion: 'EN_PROCESO',
    fechaFinalizacion: null,
  };

  const coberturaMock: CoberturaCurso = {
    esEvaluable: true,
    estadoConfiguracion: 'CONFIGURADA',
    todasLasCompetenciasCubiertas: true,
    competenciasExigibles: [
      {
        id: 'c1',
        nombre: 'Explica el mundo físico basándose en conocimientos científicos',
      },
      {
        id: 'c2',
        nombre: 'Indaga mediante métodos científicos para construir conocimientos',
      },
    ],
    competenciasCubiertas: [],
    competenciasFaltantes: [],
    hojas: [],
    totalExigibles: 2,
    totalCubiertas: 2,
    observaciones: [],
  };

  it('inicia mostrando la Vista 1 (Tarjetas de Competencias del Bimestre)', async () => {
    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'e1',
            titulo: 'Actividad 1',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre:
              'Explica el mundo físico basándose en conocimientos científicos',
            total: 6,
            calificados: 6,
            porcentaje: 100,
          },
        ],
        hojas: [],
      },
    });

    // Esperar a que se procese cargarDatos
    await flushPromises();

    expect(wrapper.text()).toContain('Consolidación de Competencias del Bimestre 2');
    expect(wrapper.text()).toContain('Explica el mundo físico');
    expect(wrapper.text()).toContain('Indaga mediante métodos científicos');
    expect(wrapper.text()).toContain('Criterio Metodológico Institucional');
  });

  it('cambia a la Vista 2 (Matriz) al seleccionar una competencia', async () => {
    const wrapper = mount(ConsolidacionCompetenciasColegiada, {
      props: {
        curso: cursoMock,
        periodoId: 'per-1',
        periodoNombre: 'Bimestre 2',
        cobertura: coberturaMock,
        itemsArbol: [
          {
            tipo: 'HOJA_RAIZ',
            id: 'e1',
            titulo: 'Actividad 1',
            descripcion: '',
            peso: 1,
            pesoCursoPorcentaje: 100,
            competenciaNombre:
              'Explica el mundo físico basándose en conocimientos científicos',
            total: 6,
            calificados: 6,
            porcentaje: 100,
          },
        ],
        hojas: [],
      },
    });

    await flushPromises();

    const botonIngresar = wrapper.findAll('button').find((b) =>
      b.text().includes('Ingresar a consolidación'),
    );
    expect(botonIngresar).toBeDefined();

    await botonIngresar!.trigger('click');

    // Ahora debe mostrar la vista de la matriz
    expect(wrapper.text()).toContain('Matriz de estudiantes');
    expect(wrapper.text()).toContain('Volver a competencias del área');

    // Click en volver
    const botonVolver = wrapper.find('.matriz-comp__btn-volver');
    await botonVolver.trigger('click');

    // Vuelve a la lista de tarjetas
    expect(wrapper.text()).toContain('Consolidación de Competencias del Bimestre 2');
  });
});
