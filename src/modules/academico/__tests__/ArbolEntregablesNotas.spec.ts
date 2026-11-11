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
});
