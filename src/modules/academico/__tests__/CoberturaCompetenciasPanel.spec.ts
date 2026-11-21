import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';

import CoberturaCompetenciasPanel from '../components/evaluaciones/CoberturaCompetenciasPanel.vue';
import type { CoberturaCurso } from '../types/EvaluacionesNotas';

describe('CoberturaCompetenciasPanel', () => {
  const coberturaMock: CoberturaCurso = {
    esEvaluable: true,
    estadoConfiguracion: 'CONFIGURADA',
    todasLasCompetenciasCubiertas: true,
    totalExigibles: 3,
    totalCubiertas: 3,
    observaciones: [],
    competenciasExigibles: [
      { id: 'c1', nombre: 'Asume una vida saludable' },
      { id: 'c2', nombre: 'Se desenvuelve de manera autónoma a través de su motricidad' },
      { id: 'c3', nombre: 'Interactúa a través de sus habilidades sociomotrices' },
    ],
    competenciasCubiertas: [
      { id: 'c1', nombre: 'Asume una vida saludable' },
      { id: 'c2', nombre: 'Se desenvuelve de manera autónoma a través de su motricidad' },
      { id: 'c3', nombre: 'Interactúa a través de sus habilidades sociomotrices' },
    ],
    competenciasFaltantes: [],
    hojas: [
      { id: 'h1', titulo: 'Unidad 1 (Hoja 1.1)', competenciaId: 'c1' },
      { id: 'h2', titulo: 'Unidad 2', competenciaId: 'c1' },
      { id: 'h3', titulo: 'Unidad 1 (Hoja 1.2)', competenciaId: 'c2' },
      { id: 'h4', titulo: 'Unidad 2 (Hoja 2.1)', competenciaId: 'c2' },
      { id: 'h5', titulo: 'Unidad 2 (Hoja 2.2)', competenciaId: 'c3' },
    ],
  };

  it('renderiza el título y subtítulo oficial del panel de cobertura curricular', () => {
    const wrapper = mount(CoberturaCompetenciasPanel, {
      props: { cobertura: coberturaMock },
    });

    expect(wrapper.find('#titulo-cobertura').text()).toBe(
      'Panel de Cobertura Curricular de Competencias',
    );
    expect(wrapper.text()).toContain(
      'Validación de instrumentos frente al Currículo Nacional (CNEB)',
    );
    expect(wrapper.find('.cobertura__estado').text()).toContain(
      'CONFIGURADA · 100% de competencias cubiertas',
    );
    expect(wrapper.find('.cobertura__estado--exito').exists()).toBe(true);
  });

  it('muestra las tarjetas de competencias con el conteo de hojas terminales y nombres de hojas', async () => {
    const wrapper = mount(CoberturaCompetenciasPanel, {
      props: { cobertura: coberturaMock },
    });
    await wrapper.get('.cobertura__disparador').trigger('click');

    const tarjetas = wrapper.findAll('.cobertura__tarjeta');
    expect(tarjetas).toHaveLength(3);

    // Competencia 1
    expect(tarjetas[0]!.text()).toContain('COMPETENCIA 1');
    expect(tarjetas[0]!.text()).toContain('2 hojas terminales');
    expect(tarjetas[0]!.text()).toContain('Asume una vida saludable');
    expect(tarjetas[0]!.text()).toContain('Cubierta en Unidad 1 (Hoja 1.1) y Unidad 2');

    // Competencia 2
    expect(tarjetas[1]!.text()).toContain('COMPETENCIA 2');
    expect(tarjetas[1]!.text()).toContain('2 hojas terminales');
    expect(tarjetas[1]!.text()).toContain(
      'Se desenvuelve de manera autónoma a través de su motricidad',
    );
    expect(tarjetas[1]!.text()).toContain('Cubierta en Unidad 1 (Hoja 1.2) y Unidad 2 (Hoja 2.1)');

    // Competencia 3
    expect(tarjetas[2]!.text()).toContain('COMPETENCIA 3');
    expect(tarjetas[2]!.text()).toContain('1 hoja terminal');
    expect(tarjetas[2]!.text()).toContain('Interactúa a través de sus habilidades sociomotrices');
    expect(tarjetas[2]!.text()).toContain('Cubierta en Unidad 2 (Hoja 2.2)');
  });

  it('muestra advertencia cuando una competencia no tiene hojas terminales asignadas', async () => {
    const coberturaIncompleta: CoberturaCurso = {
      ...coberturaMock,
      todasLasCompetenciasCubiertas: false,
      totalCubiertas: 2,
      competenciasFaltantes: [
        { id: 'c3', nombre: 'Interactúa a través de sus habilidades sociomotrices' },
      ],
      hojas: coberturaMock.hojas.filter((h) => h.competenciaId !== 'c3'),
    };

    const wrapper = mount(CoberturaCompetenciasPanel, {
      props: { cobertura: coberturaIncompleta },
    });
    await wrapper.get('.cobertura__disparador').trigger('click');

    const tarjetas = wrapper.findAll('.cobertura__tarjeta');
    expect(tarjetas[2]!.text()).toContain('0 hojas terminales');
    expect(tarjetas[2]!.text()).toContain('Sin entregables hoja en este periodo');
    expect(wrapper.find('.cobertura__estado').text()).toContain(
      'CONFIGURADA · 67% de competencias cubiertas',
    );
  });

  it('no cuenta entregables en estado BORRADOR para las competencias', async () => {
    const coberturaConBorrador: CoberturaCurso = {
      ...coberturaMock,
      hojas: [
        { id: 'h1', titulo: 'Hoja Publicada', competenciaId: 'c1', estado: 'HABILITADO' },
        { id: 'h2', titulo: 'Hoja en Borrador', competenciaId: 'c1', estado: 'BORRADOR' },
      ],
    };

    const wrapper = mount(CoberturaCompetenciasPanel, {
      props: { cobertura: coberturaConBorrador },
    });
    await wrapper.get('.cobertura__disparador').trigger('click');

    const tarjetas = wrapper.findAll('.cobertura__tarjeta');
    expect(tarjetas[0]!.text()).toContain('1 hoja terminal');
    expect(tarjetas[0]!.text()).toContain('Cubierta en Hoja Publicada');
    expect(tarjetas[0]!.text()).not.toContain('Hoja en Borrador');
  });
});
