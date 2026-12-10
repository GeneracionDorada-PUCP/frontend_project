import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ModalCalculoCurso from '../components/evaluaciones/ModalCalculoCurso.vue';
import { calificacionesService } from '../services/calificacionesService';
import type { DetalleCalificaciones } from '../types/Calificaciones';
import type { ItemArbolEntregable } from '../types/CalculoPadre';
import type { HojaCursoNotas, ResumenCursoNotas } from '../types/EvaluacionesNotas';

describe('ModalCalculoCurso (Consolidación general del curso AC-H16)', () => {
  const cursoMock: ResumenCursoNotas = {
    asignacionCursoId: 'asig1',
    curso: 'Matemática',
    areaCurricular: 'Matemática',
    docente: 'Profesor Carlos',
    grado: '3ro',
    seccion: 'A',
    anioEscolarId: 'anio1',
    anio: 2026,
    periodoAcademicoId: 'p1',
    periodoOrden: 1,
    periodoEstado: 'ABIERTO',
    estudiantes: 2,
    entregablesHoja: 2,
    entregablesBorrador: 0,
    entregablesCompletos: 2,
    estudiantesCompletos: 2,
    registrosCalificados: 4,
    registrosExigidos: 4,
    exonerados: 0,
    porcentaje: 100,
    estadoFinalizacion: 'EN_PROCESO',
    fechaFinalizacion: null,
  };

  const hojaRaiz1: HojaCursoNotas = {
    id: 'h1',
    titulo: 'Primera evaluacion',
    descripcion: 'A',
    estado: 'HABILITADO',
    fechaLimite: null,
    pesoComponente: 1,
    unidad: null,
    competencia: null,
    total: 2,
    calificados: 2,
    exonerados: 0,
    pendientes: 0,
    noVerificables: 0,
  };

  const hojaHija4: HojaCursoNotas = {
    id: 'h4_1',
    titulo: 'Cuarta evaluacion P1',
    descripcion: 'D1',
    estado: 'HABILITADO',
    fechaLimite: null,
    pesoComponente: 1,
    unidad: { id: 'u4', titulo: 'Cuarta evaluación', pesoComponente: 1 },
    competencia: null,
    total: 2,
    calificados: 2,
    exonerados: 0,
    pendientes: 0,
    noVerificables: 0,
  };

  const itemsMock: ItemArbolEntregable[] = [
    {
      tipo: 'HOJA_RAIZ',
      id: 'h1',
      titulo: 'Primera evaluacion',
      peso: 1,
      pesoCursoPorcentaje: 50,
      total: 2,
      calificados: 2,
      porcentaje: 100,
      hoja: hojaRaiz1,
    },
    {
      tipo: 'PADRE',
      id: 'u4',
      titulo: 'Cuarta evaluación',
      peso: 1,
      pesoCursoPorcentaje: 50,
      hijos: [hojaHija4],
      total: 2,
      calificados: 2,
      porcentaje: 100,
    },
  ];

  const detalleH1: DetalleCalificaciones = {
    entregable: { id: 'h1', titulo: 'Primera evaluacion', fechaLimite: '2026-04-10', peso: 1, competencia: null },
    curso: 'Matemática',
    seccion: '3ro A',
    anio: 2026,
    configuracion: { tipoRegistro: 'CUANTITATIVO', minimo: 0, maximo: 20, niveles: [] },
    estudiantes: [
      {
        matriculaId: 'm1',
        codigo: 'EST001',
        nombre: 'Alvarado Gómez, Carlos',
        nota: 16,
        nivel: null,
        estado: 'CALIFICADA',
        coberturaExoneracion: 'NO_APLICA',
      },
      {
        matriculaId: 'm2',
        codigo: 'EST002',
        nombre: 'Benítez Ramos, Diana',
        nota: 14,
        nivel: null,
        estado: 'CALIFICADA',
        coberturaExoneracion: 'NO_APLICA',
      },
    ],
  };

  const detalleH4: DetalleCalificaciones = {
    entregable: { id: 'h4_1', titulo: 'Cuarta evaluacion P1', fechaLimite: '2026-04-10', peso: 1, competencia: null },
    curso: 'Matemática',
    seccion: '3ro A',
    anio: 2026,
    configuracion: { tipoRegistro: 'CUANTITATIVO', minimo: 0, maximo: 20, niveles: [] },
    estudiantes: [
      {
        matriculaId: 'm1',
        codigo: 'EST001',
        nombre: 'Alvarado Gómez, Carlos',
        nota: 18,
        nivel: null,
        estado: 'CALIFICADA',
        coberturaExoneracion: 'NO_APLICA',
      },
      {
        matriculaId: 'm2',
        codigo: 'EST002',
        nombre: 'Benítez Ramos, Diana',
        nota: 10,
        nivel: null,
        estado: 'CALIFICADA',
        coberturaExoneracion: 'NO_APLICA',
      },
    ],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(calificacionesService, 'obtener').mockImplementation(async (id: string) => {
      if (id === 'h1') {
        return detalleH1;
      }
      if (id === 'h4_1') {
        return detalleH4;
      }
      throw new Error('Not found');
    });
  });

  function montarModal() {
    return mount(ModalCalculoCurso, {
      props: {
        abierto: true,
        curso: cursoMock,
        items: itemsMock,
        hojas: [hojaRaiz1, hojaHija4],
        periodoNombre: 'Bimestre 1',
        tipoRegistro: 'CUANTITATIVO',
      },
      global: {
        stubs: {
          BaseModal: {
            props: ['titulo'],
            template: '<div class="base-modal-stub"><slot /></div>',
          },
        },
      },
    });
  }

  it('renderiza el modal con los componentes de nivel 1 del curso y la nota institucional', async () => {
    const wrapper = montarModal();
    await flushPromises();

    expect(wrapper.text()).toContain('Nota institucional de consolidación del curso:');
    expect(wrapper.text()).toContain('Primera evaluacion');
    expect(wrapper.text()).toContain('Cuarta evaluación');
  });

  it('calcula la consolidación general del curso para cada estudiante', async () => {
    const wrapper = montarModal();
    await flushPromises();

    // Carlos Alvarado: (16*1 + 18*1) / 2 = 34 / 2 = 17.00 -> se muestra 17 (Nivel A)
    expect(wrapper.text()).toContain('Alvarado Gómez, Carlos');
    expect(wrapper.text()).not.toContain('17.00');
    expect(wrapper.text()).toContain('17');

    // Diana Benítez: (14*1 + 10*1) / 2 = 24 / 2 = 12.00 -> se muestra 12 (Nivel B)
    expect(wrapper.text()).toContain('Benítez Ramos, Diana');
    expect(wrapper.text()).toContain('12');
  });

  it('despliega y contrae la fila compacta con la fórmula formal del curso', async () => {
    const wrapper = montarModal();
    await flushPromises();

    expect(wrapper.find('.calculo-curso__fila-desglose').exists()).toBe(false);

    const botonDesglose = wrapper.findAll('.calculo-curso__btn-desglose')[0]!;
    await botonDesglose.trigger('click');

    expect(wrapper.find('.calculo-curso__fila-desglose').exists()).toBe(true);
    expect(wrapper.find('.calculo-curso__tarjeta-compacta').text()).toContain(
      'Cálculo formal del curso:',
    );
    expect(wrapper.find('.calculo-curso__compacta-formula').text()).toContain('17.00');

    await botonDesglose.trigger('click');
    expect(wrapper.find('.calculo-curso__fila-desglose').exists()).toBe(false);
  });
});
