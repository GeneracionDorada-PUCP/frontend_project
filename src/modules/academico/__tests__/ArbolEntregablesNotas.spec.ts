import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ArbolEntregablesNotas, {
  type GrupoEntregables,
} from '../components/evaluaciones/ArbolEntregablesNotas.vue';
import type { HojaCursoNotas } from '../types/EvaluacionesNotas';

describe('ArbolEntregablesNotas (AC-H16 UX)', () => {
  const hojasMock: HojaCursoNotas[] = [
    {
      id: 'h1',
      titulo: 'Actividad 1 — Biología celular',
      descripcion: 'Informe de laboratorio',
      estado: 'HABILITADO',
      fechaLimite: '2026-04-10',
      pesoComponente: 30,
      unidad: { id: 'u1', titulo: 'Unidad 1 — Seres Vivos', pesoComponente: 50 },
      competencia: { id: 'c1', nombre: 'Indaga mediante métodos científicos' },
      total: 30,
      calificados: 30,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    },
    {
      id: 'h2',
      titulo: 'Actividad 2 — Genética',
      descripcion: 'Cuestionario guiado',
      estado: 'HABILITADO',
      fechaLimite: '2026-04-20',
      pesoComponente: 70,
      unidad: { id: 'u1', titulo: 'Unidad 1 — Seres Vivos', pesoComponente: 50 },
      competencia: { id: 'c1', nombre: 'Indaga mediante métodos científicos' },
      total: 30,
      calificados: 15,
      exonerados: 1,
      pendientes: 14,
      noVerificables: 0,
    },
  ];

  const gruposMock: GrupoEntregables[] = [
    {
      id: 'u1',
      titulo: 'Unidad 1 — Seres Vivos',
      peso: 50,
      total: 60,
      calificados: 45,
      porcentaje: 75,
      hojas: hojasMock,
    },
  ];

  it('renderiza la tabla del árbol jerárquico con padres e hijos', () => {
    const wrapper = mount(ArbolEntregablesNotas, {
      props: {
        grupos: gruposMock,
        hojas: hojasMock,
        cursoEditable: true,
        totalEstudiantes: 30,
      },
    });

    expect(wrapper.find('.arbol-entregables__tabla').exists()).toBe(true);
    expect(wrapper.find('.arbol-entregables__fila--padre').text()).toContain(
      'Unidad 1 — Seres Vivos',
    );
    expect(wrapper.find('.arbol-entregables__badge--padre').text()).toBe('Padre (Nivel 1)');
    expect(wrapper.findAll('.arbol-entregables__fila--hoja')).toHaveLength(2);
    expect(wrapper.find('.arbol-entregables__fila--padre .arbol-entregables__tag-competencia').text()).toContain(
      'Indaga mediante métodos científicos',
    );
    expect(
      wrapper
        .findAll('.arbol-entregables__fila--hoja .arbol-entregables__col-competencia')
        .every((celda) => celda.text() === 'Sin competencia directa'),
    ).toBe(true);
  });

  it('emite verCalculoPadre con los datos del padre y sus hojas hijas al presionar el botón', async () => {
    const wrapper = mount(ArbolEntregablesNotas, {
      props: {
        grupos: gruposMock,
        hojas: hojasMock,
        cursoEditable: true,
        totalEstudiantes: 30,
      },
    });

    const botonPadre = wrapper.get('.arbol-entregables__btn-padre');
    expect(botonPadre.text()).toContain('Ver cálculo del padre');

    await botonPadre.trigger('click');

    expect(wrapper.emitted('verCalculoPadre')).toHaveLength(1);
    const [padreEmitido, hojasEmitidas] = wrapper.emitted('verCalculoPadre')![0] as [
      { id: string; titulo: string; peso: number },
      HojaCursoNotas[],
    ];
    expect(padreEmitido.id).toBe('u1');
    expect(padreEmitido.titulo).toBe('Unidad 1 — Seres Vivos');
    expect(hojasEmitidas).toHaveLength(2);
  });

  it('emite abrirHoja al presionar el botón Registrar notas de una hoja', async () => {
    const wrapper = mount(ArbolEntregablesNotas, {
      props: {
        grupos: gruposMock,
        hojas: hojasMock,
        cursoEditable: true,
        totalEstudiantes: 30,
      },
    });

    const filasHojas = wrapper.findAll('.arbol-entregables__fila--hoja');
    const botonHoja1 = filasHojas[0]!.find('button');
    expect(botonHoja1.text()).toContain('Registrar notas');

    await botonHoja1.trigger('click');

    expect(wrapper.emitted('abrirHoja')).toEqual([['h1']]);
  });

  it('muestra Consultar notas cuando el curso no es editable', () => {
    const wrapper = mount(ArbolEntregablesNotas, {
      props: {
        grupos: gruposMock,
        hojas: hojasMock,
        cursoEditable: false,
        totalEstudiantes: 30,
      },
    });

    const filasHojas = wrapper.findAll('.arbol-entregables__fila--hoja');
    expect(filasHojas[0]!.find('button').text()).toContain('Consultar notas');
  });

  it('renderiza items normalizados (padres e hijas raíz) y permite colapsar/expandir el padre', async () => {
    const itemsMock = [
      {
        tipo: 'PADRE' as const,
        id: 'padre4',
        titulo: 'Cuarta evaluación',
        peso: 1,
        pesoCursoPorcentaje: 20,
        competenciaNombre: null,
        hijos: [
          {
            id: 'hijo4_1',
            titulo: 'Cuarta evaluacion P1',
            descripcion: 'D1',
            estado: 'HABILITADO' as const,
            fechaLimite: null,
            pesoComponente: 1,
            unidad: { id: 'padre4', titulo: 'Cuarta evaluación', pesoComponente: 1 },
            competencia: null,
            total: 2,
            calificados: 2,
            exonerados: 0,
            pendientes: 0,
            noVerificables: 0,
          },
        ],
        total: 2,
        calificados: 2,
        porcentaje: 100,
      },
      {
        tipo: 'HOJA_RAIZ' as const,
        id: 'hoja1',
        titulo: 'Primera evaluacion',
        descripcion: 'A',
        peso: 1,
        pesoCursoPorcentaje: 20,
        competenciaNombre: null,
        total: 2,
        calificados: 2,
        porcentaje: 100,
      },
    ];

    const wrapper = mount(ArbolEntregablesNotas, {
      props: {
        items: itemsMock,
        cursoEditable: true,
        totalEstudiantes: 2,
      },
    });

    // Debe mostrar la fila del padre con 20%
    const filaPadre = wrapper.find('.arbol-entregables__fila--padre');
    expect(filaPadre.text()).toContain('Cuarta evaluación');
    expect(filaPadre.text()).toContain('20%');

    // Debe mostrar la hoja raíz directamente al nivel 1 con 20%
    const filaRaiz = wrapper.find('.arbol-entregables__fila--raiz');
    expect(filaRaiz.text()).toContain('Primera evaluacion');
    expect(filaRaiz.text()).toContain('20%');

    // Inicialmente el hijo del padre está visible (expandido por defecto)
    expect(wrapper.find('.arbol-entregables__fila--hijo').exists()).toBe(true);
    expect(wrapper.find('.arbol-entregables__fila--hijo').text()).toContain('Cuarta evaluacion P1');

    // Click en el toggle para colapsar
    const botonToggle = wrapper.find('.arbol-entregables__btn-toggle');
    await botonToggle.trigger('click');

    // Ahora la fila del hijo está colapsada
    expect(wrapper.find('.arbol-entregables__fila--hijo').exists()).toBe(false);

    // Click de nuevo para volver a expandir
    await botonToggle.trigger('click');
    expect(wrapper.find('.arbol-entregables__fila--hijo').exists()).toBe(true);

    // No debe renderizar fila de pie de consolidación general (ya que el botón está en la cabecera)
    expect(wrapper.find('tfoot').exists()).toBe(false);
  });
});

