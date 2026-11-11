import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ModalRevisionContenidos from '../components/evaluaciones/ModalRevisionContenidos.vue';
import type { HojaCursoNotas, ResumenCursoNotas } from '../types/EvaluacionesNotas';

describe('ModalRevisionContenidos (AC-H16 UX Pág. 10)', () => {
  const cursoMock: ResumenCursoNotas = {
    asignacionCursoId: 'a1',
    curso: 'Química',
    areaCurricular: 'Ciencia y Tecnología',
    docente: 'Laura Mendoza',
    grado: '4to de Secundaria',
    seccion: 'B',
    anioEscolarId: 'anio2026',
    anio: 2026,
    periodoAcademicoId: 'p1',
    periodoOrden: 1,
    periodoEstado: 'ABIERTO',
    estudiantes: 25,
    entregablesHoja: 2,
    entregablesBorrador: 0,
    entregablesCompletos: 1,
    estudiantesCompletos: 20,
    registrosCalificados: 45,
    registrosExigidos: 50,
    exonerados: 0,
    porcentaje: 90,
    estadoFinalizacion: 'EN_PROCESO',
    fechaFinalizacion: null,
  };

  const hojasMock: HojaCursoNotas[] = [
    {
      id: 'h1',
      titulo: 'Informe de Laboratorio',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: '2026-04-12',
      pesoComponente: 50,
      unidad: { id: 'u1', titulo: 'Unidad 1', pesoComponente: 100 },
      competencia: { id: 'c1', nombre: 'Explica el mundo físico' },
      total: 25,
      calificados: 25,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    },
    {
      id: 'h2',
      titulo: 'Examen de Tabla Periódica',
      descripcion: null,
      estado: 'HABILITADO',
      fechaLimite: '2026-04-26',
      pesoComponente: 50,
      unidad: { id: 'u1', titulo: 'Unidad 1', pesoComponente: 100 },
      competencia: { id: 'c1', nombre: 'Explica el mundo físico' },
      total: 25,
      calificados: 20,
      exonerados: 0,
      pendientes: 5,
      noVerificables: 0,
    },
  ];

  function montarModal(hojas: HojaCursoNotas[] = hojasMock) {
    return mount(ModalRevisionContenidos, {
      props: {
        abierto: true,
        curso: cursoMock,
        hojas,
        periodoNombre: 'Bimestre 1',
        cursoEditable: true,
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

  it('muestra las tarjetas de métricas del periodo con nómina y notas pendientes', () => {
    const wrapper = montarModal();

    expect(wrapper.text()).toContain('25 estudiantes');
    expect(wrapper.text()).toContain('2 entregables');
    expect(wrapper.text()).toContain('5 registros');
    expect(wrapper.text()).toContain('Calificaciones pendientes de registrar:');
  });

  it('emite irAHoja al presionar Completar notas en la hoja con pendientes', async () => {
    const wrapper = montarModal();

    const botonCompletar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Completar notas'))!;
    expect(botonCompletar).toBeDefined();

    await botonCompletar.trigger('click');

    expect(wrapper.emitted('irAHoja')).toEqual([['h2']]);
  });

  it('permite proceder a la finalización cuando no hay pendientes', async () => {
    const hojasCompletas = hojasMock.map((h) => ({
      ...h,
      calificados: 25,
      pendientes: 0,
    }));

    const wrapper = montarModal(hojasCompletas);

    expect(wrapper.text()).toContain('¡Todo listo para finalizar contenidos!');
    const botonFinalizar = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Finalizar registro de contenidos'))!;
    expect(botonFinalizar.attributes('disabled')).toBeUndefined();

    await botonFinalizar.trigger('click');
    expect(wrapper.emitted('confirmarCierre')).toHaveLength(1);
  });
});
