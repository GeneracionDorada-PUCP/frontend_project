import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ModalFinalizarCompetencias from '../components/evaluaciones/ModalFinalizarCompetencias.vue';
import type { CompetenciaBimestreResumen } from '../types/ConsolidacionCompetencias';

describe('ModalFinalizarCompetencias (AC-H11)', () => {
  const globalStubs = {
    stubs: {
      BaseModal: {
        props: ['titulo'],
        template: '<div class="base-modal-stub"><slot /><slot name="pie" /></div>',
      },
    },
  };

  const competenciasMock: CompetenciaBimestreResumen[] = [
    {
      competenciaId: 'c1',
      codigo: 'C1',
      nombre: 'Explica el mundo físico',
      descripcion: 'Comprende conocimientos científicos...',
      cursosAportantes: ['Física', 'Química'],
      totalEntregables: 2,
      entregablesCompletados: 2,
      totalEstudiantes: 6,
      estudiantesValidados: 6,
      empatesCriticos: 0,
      exonerados: 0,
      estado: 'VALIDADA',
      trabajadaEnBimestre: true,
    },
    {
      competenciaId: 'c2',
      codigo: 'C2',
      nombre: 'Indaga mediante métodos científicos',
      descripcion: 'Problematiza situaciones...',
      cursosAportantes: ['Química', 'Biología'],
      totalEntregables: 2,
      entregablesCompletados: 2,
      totalEstudiantes: 6,
      estudiantesValidados: 6,
      empatesCriticos: 0,
      exonerados: 0,
      estado: 'VALIDADA',
      trabajadaEnBimestre: true,
    },
  ];

  it('habilita la confirmación si todas las competencias trabajadas están validadas y sin empates', () => {
    const wrapper = mount(ModalFinalizarCompetencias, {
      props: {
        abierto: true,
        areaNombre: 'Ciencia y Tecnología',
        periodoNombre: 'Bimestre 2',
        gradoSeccion: '4.° Secundaria A',
        docenteNombre: 'Prof. Ana Salas',
        competencias: competenciasMock,
      },
      global: globalStubs,
    });

    expect(wrapper.text()).toContain('Advertencia de Inmutabilidad Normativa');
    expect(wrapper.text()).toContain('Explica el mundo físico');
    expect(wrapper.text()).toContain('Indaga mediante métodos científicos');

    const botones = wrapper.findAll('button');
    const botonConfirmar = botones.find((b) =>
      b.text().includes('Finalizar fase de competencias colegiada'),
    );
    expect(botonConfirmar).toBeDefined();
    expect(botonConfirmar!.attributes('disabled')).toBeUndefined();
  });

  it('bloquea el botón si existe algún empate bimodal crítico sin resolver', () => {
    const competenciasConEmpate: CompetenciaBimestreResumen[] = [
      {
        ...competenciasMock[0]!,
        empatesCriticos: 1,
        estudiantesValidados: 5,
        estado: 'PENDIENTE_VALIDAR',
      },
      competenciasMock[1]!,
    ];

    const wrapper = mount(ModalFinalizarCompetencias, {
      props: {
        abierto: true,
        areaNombre: 'Ciencia y Tecnología',
        periodoNombre: 'Bimestre 2',
        gradoSeccion: '4.° Secundaria A',
        docenteNombre: 'Prof. Ana Salas',
        competencias: competenciasConEmpate,
      },
      global: globalStubs,
    });

    expect(wrapper.text()).toContain('No se puede finalizar la fase de competencias');
    expect(wrapper.text()).toContain('1 empate(s) crítico(s) bimodal(es)');

    const botones = wrapper.findAll('button');
    const botonConfirmar = botones.find((b) =>
      b.text().includes('Finalizar fase de competencias colegiada'),
    );
    expect(botonConfirmar!.attributes('disabled')).toBeDefined();
  });
});
