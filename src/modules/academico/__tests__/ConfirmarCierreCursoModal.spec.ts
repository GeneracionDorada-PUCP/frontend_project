import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ConfirmarCierreCursoModal from '../components/evaluaciones/ConfirmarCierreCursoModal.vue';
import type { ResumenCursoNotas } from '../types/EvaluacionesNotas';

const cursoBase: ResumenCursoNotas = {
  asignacionCursoId: 'asig-1',
  curso: 'Álgebra y Trigonometría',
  areaCurricular: 'Matemática',
  docente: 'Profesor Prueba',
  grado: '3ro de Secundaria',
  seccion: 'A',
  anioEscolarId: 'anio-1',
  anio: 2026,
  periodoAcademicoId: 'per-1',
  periodoOrden: 1,
  periodoEstado: 'ABIERTO',
  estudiantes: 4,
  entregablesHoja: 11,
  entregablesBorrador: 0,
  entregablesCompletos: 11,
  estudiantesCompletos: 4,
  registrosCalificados: 44,
  registrosExigidos: 44,
  exonerados: 0,
  porcentaje: 100,
  estadoFinalizacion: 'EN_PROCESO',
  fechaFinalizacion: null,
};

describe('ConfirmarCierreCursoModal', () => {
  it('sin borradores muestra resumen normal y no incluye advertencia de borradores', () => {
    const wrapper = mount(ConfirmarCierreCursoModal, {
      props: {
        curso: cursoBase,
        validacion: null,
        periodoNombre: 'Bimestre 1',
        modelValue: true,
      },
      global: {
        stubs: {
          BaseModal: {
            props: ['titulo'],
            template: '<div class="base-modal-stub"><slot /><slot name="pie" /></div>',
          },
        },
      },
    });

    expect(wrapper.text()).toContain('11 entregables');
    expect(wrapper.text()).not.toContain('en borrador');
    expect(wrapper.text()).not.toContain('Entregables en borrador:');
  });

  it('con entregables en borrador muestra conteo y nota de advertencia sobre borradores', () => {
    const cursoConBorrador = {
      ...cursoBase,
      entregablesBorrador: 2,
    };

    const wrapper = mount(ConfirmarCierreCursoModal, {
      props: {
        curso: cursoConBorrador,
        validacion: null,
        periodoNombre: 'Bimestre 1',
        modelValue: true,
      },
      global: {
        stubs: {
          BaseModal: {
            props: ['titulo'],
            template: '<div class="base-modal-stub"><slot /><slot name="pie" /></div>',
          },
        },
      },
    });

    expect(wrapper.text()).toContain('2 en borrador');
    expect(wrapper.text()).toContain('2 borradores sin publicar');
    expect(wrapper.text()).toContain('Entregables en borrador:');
    expect(wrapper.text()).toContain('quedarán archivados permanentemente');
  });
});

