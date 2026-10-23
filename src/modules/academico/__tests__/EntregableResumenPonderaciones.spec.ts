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
    const segmentos = wrapper.findAll('.ponderaciones-resumen__segmento');
    expect(segmentos).toHaveLength(1);
    expect(segmentos[0]!.attributes('aria-label')).toContain(
      'Proyecto de ciencias, peso 2, 33.33 %',
    );
    expect(segmentos[0]!.attributes('style')).toContain('flex-grow: 100;');
    expect(wrapper.get('.distribucion__porcentaje').text()).toBe('33.33 %');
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
    expect(wrapper.findAll('.ponderaciones-resumen__barra')).toHaveLength(1);
    expect(wrapper.findAll('.ponderaciones-resumen__segmento')).toHaveLength(1);
    expect(wrapper.findAll('[role="meter"]')).toHaveLength(0);
    expect(wrapper.findAll('.distribucion__porcentaje').map((item) => item.text())).toEqual([
      '33.33 %',
      '16.67 %',
      '16.67 %',
    ]);
    expect(wrapper.findAll('dd').map((dd) => dd.text())).toEqual(['6', '1']);
    wrapper.unmount();
  });

  it('presenta pesos cero con la barra vacía y la leyenda, sin dividir por cero', () => {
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
    expect(wrapper.get('.ponderaciones-resumen__segmento').attributes('style')).toContain(
      'flex-grow: 0;',
    );
    expect(wrapper.get('.distribucion__porcentaje').text()).toBe('0 %');
    expect(wrapper.text()).toContain('la suma de pesos es 0');
    expect(wrapper.text()).not.toMatch(/NaN|Infinity/);
    wrapper.unmount();
  });

  it('usa los pesos originales en orden y conserva los porcentajes redondeados del servidor', () => {
    const pesos = [2, 2, 8, 20, 1, 1];
    const porcentajes = [5.88, 5.88, 23.53, 58.82, 2.94, 2.94];
    const entregables = pesos.map((pesoComponente, indice) => ({
      id: `raiz-${indice}`,
      titulo: `Actividad ${indice + 1}`,
      pesoComponente,
      porcentajeRelativo: porcentajes[indice]!,
      esPadre: true,
    }));
    const wrapper = mount(EntregableResumenPonderaciones, {
      props: {
        resumen: { ...resumen, totalPesoPadres: 34, cantidadEntregables: 6, entregables },
      },
    });
    const segmentos = wrapper.findAll<HTMLButtonElement>('.ponderaciones-resumen__segmento');
    const filas = wrapper.findAll('.ponderaciones-resumen__lista > li');
    expect(segmentos).toHaveLength(6);
    segmentos.forEach((segmento, indice) => {
      expect(Number(segmento.element.style.flexGrow)).toBeCloseTo((pesos[indice]! / 34) * 100, 10);
    });
    filas.forEach((fila, indice) => {
      expect(fila.get('.distribucion__nombre strong').text()).toBe(entregables[indice]!.titulo);
      expect(fila.get('.distribucion__peso').text()).toBe(`Peso ${pesos[indice]}`);
      expect(fila.get('.distribucion__porcentaje').text()).toBe(`${porcentajes[indice]} %`);
      expect(fila.get<HTMLElement>('.distribucion__indicador').element.style.backgroundColor).toBe(
        segmentos[indice]!.element.style.backgroundColor,
      );
    });
    expect(wrapper.get('.ponderaciones-resumen__formula p').text()).toBe(resumen.formulaTexto);
    expect(wrapper.findAll('dd').map((dd) => dd.text())).toEqual(['34', '6']);
    wrapper.unmount();
  });

  it('mantiene un peso diminuto aunque el porcentaje del servidor se redondee a cero', () => {
    const tituloLargo = 'Investigación interdisciplinaria y presentación de resultados '.repeat(8);
    const wrapper = mount(EntregableResumenPonderaciones, {
      props: {
        resumen: {
          ...resumen,
          totalPesoPadres: 10000.001,
          cantidadEntregables: 2,
          entregables: [
            {
              ...raiz,
              id: 'pequeno',
              titulo: tituloLargo,
              pesoComponente: 0.001,
              porcentajeRelativo: 0,
            },
            { ...raiz, id: 'grande', pesoComponente: 10000, porcentajeRelativo: 100 },
          ],
        },
      },
    });
    const segmento = wrapper.get<HTMLButtonElement>('.ponderaciones-resumen__segmento');
    expect(Number(segmento.element.style.flexGrow)).toBeCloseTo((0.001 / 10000.001) * 100, 12);
    expect(segmento.attributes('aria-label')).toContain(tituloLargo);
    expect(wrapper.get('.distribucion__nombre strong').text()).toBe(tituloLargo.trim());
    expect(wrapper.get('.distribucion__porcentaje').text()).toBe('0 %');
    wrapper.unmount();
  });

  it('muestra el estado vacío sin segmentos cuando no hay entregables raíz', () => {
    const wrapper = mount(EntregableResumenPonderaciones, {
      props: {
        resumen: { ...resumen, totalPesoPadres: 0, cantidadEntregables: 0, entregables: [] },
      },
    });
    expect(wrapper.find('.ponderaciones-resumen__barra').exists()).toBe(false);
    expect(wrapper.text()).toContain('La distribución estará disponible');
    expect(wrapper.text()).not.toMatch(/NaN|Infinity/);
    wrapper.unmount();
  });

  it('lleva el foco del segmento a su leyenda y mantiene las etiquetas accesibles', async () => {
    const wrapper = mount(EntregableResumenPonderaciones, {
      props: { resumen },
      attachTo: document.body,
    });
    try {
      const segmento = wrapper.get('.ponderaciones-resumen__segmento');
      const fila = wrapper.get('.ponderaciones-resumen__lista > li');
      expect(segmento.element.tagName).toBe('BUTTON');
      expect(segmento.attributes('type')).toBe('button');
      expect(segmento.attributes('tabindex')).toBe('0');
      expect(segmento.attributes('aria-controls')).toBe(fila.attributes('id'));
      await segmento.trigger('click');
      expect(document.activeElement).toBe(fila.element);
      expect(fila.attributes('tabindex')).toBe('-1');
    } finally {
      wrapper.unmount();
    }
  });

  it('actualiza la distribución cuando llega otro resumen del backend', async () => {
    const wrapper = mount(EntregableResumenPonderaciones, { props: { resumen } });
    await wrapper.setProps({
      resumen: {
        ...resumen,
        totalPesoPadres: 5,
        cantidadEntregables: 2,
        formulaTexto: 'Nueva fórmula del servidor',
        entregables: [
          { ...raiz, pesoComponente: 4, porcentajeRelativo: 80 },
          { ...raiz, id: 'otra-raiz', pesoComponente: 1, porcentajeRelativo: 20 },
        ],
      },
    });
    expect(
      wrapper
        .findAll<HTMLButtonElement>('.ponderaciones-resumen__segmento')
        .map((segmento) => segmento.element.style.flexGrow),
    ).toEqual(['80', '20']);
    expect(wrapper.findAll('dd').map((dd) => dd.text())).toEqual(['5', '2']);
    expect(wrapper.get('.ponderaciones-resumen__formula p').text()).toBe(
      'Nueva fórmula del servidor',
    );
    wrapper.unmount();
  });
});
