import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import EntregableResumenPonderaciones from '../components/entregables/EntregableResumenPonderaciones.vue';
import type { ResumenPonderacionesApiDto } from '../types/EntregablesApi';

const raiz = {
  id: 'raiz-estructurada',
  titulo: 'Proyecto de ciencias',
  pesoComponente: 2,
  porcentajeRelativo: 33.33,
  esPadre: true,
  subEntregables: [
    {
      id: 'hijo-estructurado',
      titulo: 'Avance de investigación',
      pesoComponente: 19,
      porcentajeEnPadre: 50,
      porcentajeEfectivoCurso: 16.67,
      subEntregables: [
        {
          id: 'nieto',
          titulo: 'Bibliografía',
          pesoComponente: 1,
          porcentajeEnPadre: 100,
          porcentajeEfectivoCurso: 16.67,
        },
      ],
    },
  ],
};
const resumen: ResumenPonderacionesApiDto = {
  asignacionCursoId: 'curso',
  periodoAcademicoId: 'periodo',
  totalPesoPadres: 6,
  cantidadEntregables: 1,
  formulaTexto: 'Fórmula exacta recibida del backend: (2*E7) / 6',
  entregables: [raiz],
};

describe('Resumen visual de ponderaciones', () => {
  it('conserva fórmula, porcentajes y totales del servidor sin deducir identidades del texto', () => {
    const wrapper = mount(EntregableResumenPonderaciones, { props: { resumen } });
    expect(wrapper.get('.ponderaciones-resumen__formula p').text()).toBe(resumen.formulaTexto);
    expect(wrapper.findAll('dd').map((dd) => dd.text())).toEqual(['6', '1']);
    const barras = wrapper.findAll('[role="meter"]');
    expect(barras.map((barra) => barra.attributes('aria-valuenow'))).toEqual([
      '33.33',
      '16.67',
      '16.67',
    ]);
    expect(barras[0]!.attributes('aria-label')).toContain('Proyecto de ciencias');
    expect(barras[0]!.get('span').attributes('style')).toContain('width: 33.33%');
    expect(wrapper.text()).toContain('no necesitan sumar 100');
    wrapper.unmount();
  });

  it('muestra hijos y nietos anidados sin aumentar el total de raíces ni sumar sus porcentajes', () => {
    const wrapper = mount(EntregableResumenPonderaciones, { props: { resumen } });
    expect(wrapper.get('.ponderaciones-resumen__lista > li details ul li strong').text()).toBe(
      'Avance de investigación',
    );
    expect(wrapper.text()).toContain('Bibliografía');
    expect(wrapper.text()).toContain(
      'Su participación en el curso ya está incluida en el entregable padre.',
    );
    expect(wrapper.findAll('dd').map((dd) => dd.text())).toEqual(['6', '1']);
    wrapper.unmount();
  });

  it('presenta pesos cero con barras vacías, sin calcular notas ni dividir por cero', () => {
    const wrapper = mount(EntregableResumenPonderaciones, {
      props: {
        resumen: {
          ...resumen,
          totalPesoPadres: 0,
          formulaTexto: 'La suma de pesos es 0',
          entregables: [
            {
              id: 'cero',
              titulo: 'Actividad',
              pesoComponente: 0,
              porcentajeRelativo: 0,
              esPadre: true,
            },
          ],
        },
      },
    });
    expect(wrapper.get('[role="meter"]').attributes('aria-valuenow')).toBe('0');
    expect(wrapper.get('[role="meter"] span').attributes('style')).toContain('width: 0%');
    expect(wrapper.text()).not.toMatch(/NaN|Infinity/);
    wrapper.unmount();
  });
});
