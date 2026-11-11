import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ModalCalculoPadre from '../components/evaluaciones/ModalCalculoPadre.vue';
import { calificacionesService } from '../services/calificacionesService';
import type { DetalleCalificaciones } from '../types/Calificaciones';
import type { HojaCursoNotas } from '../types/EvaluacionesNotas';

describe('ModalCalculoPadre (AC-H16 UX Pág. 11)', () => {
  const padreMock = {
    id: 'u1',
    titulo: 'Unidad 1 — Álgebra y Funciones',
    descripcion: 'Consolidación de competencias del primer bloque',
    peso: 40,
    competenciaNombre: 'Resuelve problemas de regularidad, equivalencia y cambio',
    nivel: 1,
  };

  const hijosMock: HojaCursoNotas[] = [
    {
      id: 'h1',
      titulo: 'Práctica 1',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: '2026-04-10',
      pesoComponente: 10,
      unidad: { id: 'u1', titulo: 'Unidad 1', pesoComponente: 40 },
      competencia: { id: 'c1', nombre: 'Álgebra' },
      total: 2,
      calificados: 2,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    },
    {
      id: 'h2',
      titulo: 'Proyecto Grupal',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: '2026-04-25',
      pesoComponente: 90,
      unidad: { id: 'u1', titulo: 'Unidad 1', pesoComponente: 40 },
      competencia: { id: 'c1', nombre: 'Álgebra' },
      total: 2,
      calificados: 1,
      exonerados: 0,
      pendientes: 1,
      noVerificables: 0,
    },
  ];

  const detalleH1: DetalleCalificaciones = {
    entregable: {
      id: 'h1',
      titulo: 'Práctica 1',
      fechaLimite: '2026-04-10',
      peso: 10,
      competencia: 'Álgebra',
    },
    curso: 'Matemática',
    seccion: '3ro A',
    anio: 2026,
    configuracion: {
      tipoRegistro: 'CUANTITATIVO',
      minimo: 0,
      maximo: 20,
      niveles: [],
    },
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

  const detalleH2: DetalleCalificaciones = {
    entregable: {
      id: 'h2',
      titulo: 'Proyecto Grupal',
      fechaLimite: '2026-04-25',
      peso: 90,
      competencia: 'Álgebra',
    },
    curso: 'Matemática',
    seccion: '3ro A',
    anio: 2026,
    configuracion: {
      tipoRegistro: 'CUANTITATIVO',
      minimo: 0,
      maximo: 20,
      niveles: [],
    },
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
        nota: null,
        nivel: null,
        estado: 'PENDIENTE',
        coberturaExoneracion: 'NO_APLICA',
      },
    ],
  };

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(calificacionesService, 'obtener').mockImplementation(async (id: string) => {
      if (id === 'h1') {return detalleH1;}
      if (id === 'h2') {return detalleH2;}
      throw new Error('Not found');
    });
  });

  function montarModal() {
    return mount(ModalCalculoPadre, {
      props: {
        abierto: true,
        padre: padreMock,
        hijos: hijosMock,
        asignacionCursoId: 'asig1',
        periodoAcademicoId: 'p1',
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

  it('muestra la nota metodológica institucional y la tarjeta de fórmula institucional', async () => {
    const wrapper = montarModal();
    await flushPromises();

    expect(wrapper.text()).toContain('Nota metodológica institucional:');
    expect(wrapper.text()).toContain(
      'El resultado del entregable padre es una consolidación ponderada de sus evaluaciones hijas',
    );
    expect(wrapper.text()).toContain('Fórmula Institucional de Consolidación Ponderada');
    expect(wrapper.text()).toContain(
      'Resultado Padre = ∑ (Nota Hijo × Peso Hijo) / ∑ (Pesos participantes)',
    );
  });

  it('calcula y muestra la nómina de estudiantes con promedios y estados exactos', async () => {
    const wrapper = montarModal();
    await flushPromises();

    // Carlos Alvarado: (16*10 + 18*90) / 100 = (160 + 1620) / 100 = 17.80 -> Nivel AD
    expect(wrapper.text()).toContain('Alvarado Gómez, Carlos');
    expect(wrapper.text()).toContain('17.80');
    expect(wrapper.text()).toContain('AD');

    // Diana Benítez: tiene H2 pendiente -> Estado PENDIENTE, promedio '—'
    expect(wrapper.text()).toContain('Benítez Ramos, Diana');
    expect(wrapper.text()).toContain('PENDIENTE');
  });

  it('despliega y contrae la auditoría aritmética al presionar el botón Ver cálculo', async () => {
    const wrapper = montarModal();
    await flushPromises();

    // Inicialmente no hay filas de desglose expandidas
    expect(wrapper.find('.calculo-padre__fila-desglose').exists()).toBe(false);

    // Click en "Ver cálculo" del primer estudiante (Carlos Alvarado)
    const botonDesglose = wrapper.findAll('.calculo-padre__btn-desglose')[0]!;
    expect(botonDesglose.text()).toContain('Ver cálculo');
    await botonDesglose.trigger('click');

    // Ahora existe la fila de desglose con la tarjeta de auditoría
    expect(wrapper.find('.calculo-padre__fila-desglose').exists()).toBe(true);
    expect(wrapper.find('.calculo-padre__tarjeta-desglose').text()).toContain(
      'Auditoría aritmética — Alvarado Gómez, Carlos',
    );
    expect(wrapper.text()).toContain('Ponderación por componente evaluable:');
    expect(wrapper.text()).toContain('∑ Aportes = 1780.00');
    expect(wrapper.text()).toContain('∑ Pesos participantes = 100');

    // Click nuevamente para contraer
    await botonDesglose.trigger('click');
    expect(wrapper.find('.calculo-padre__fila-desglose').exists()).toBe(false);
  });

  it('filtra estudiantes por búsqueda', async () => {
    const wrapper = montarModal();
    await flushPromises();

    await wrapper.find('input[type="search"]').setValue('Carlos');
    expect(wrapper.text()).toContain('Alvarado Gómez, Carlos');
    expect(wrapper.text()).not.toContain('Benítez Ramos, Diana');
  });
});
