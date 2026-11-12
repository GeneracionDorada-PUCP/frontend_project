import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import type {
  CompetenciaCurso,
  ContextoPadreEntregable,
  DatosFormularioEntregable,
  EditarEntregablePayload,
} from '../types/Entregable';

describe('Exclusividad de competencias en jerarquía de subentregables (AC-H16 / BE-H16-03)', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
    HTMLDialogElement.prototype.close = vi.fn<() => void>();
  });

  const competenciasPrueba: CompetenciaCurso[] = [
    { id: 'comp-1', nombre: 'Indaga mediante métodos científicos' },
    { id: 'comp-2', nombre: 'Explica el mundo físico basándose en conocimientos' },
  ];

  it('si el entregable padre tiene competencia asociada, el selector de competencia no se muestra y se muestra el aviso informativo', () => {
    const padreConCompetencia: ContextoPadreEntregable = {
      id: 'padre-1',
      nombre: 'Cuarta evaluación',
      nivelHijo: 2,
      competenciaId: 'comp-1',
      competenciaNombre: 'Indaga mediante métodos científicos',
    };

    const wrapper = mount(EntregableFormulario, {
      props: {
        valoresIniciales: null,
        cursoNombre: 'Biología',
        seccionNombre: '1A',
        periodoNombre: 'Bimestre 2',
        modo: 'crear',
        padre: padreConCompetencia,
        competencias: competenciasPrueba,
        esHoja: true,
      },
    });

    // No debe existir el select de competencia
    expect(wrapper.find('#entregable-competencia').exists()).toBe(false);

    // Debe mostrarse el aviso bloqueado con el nombre de la competencia del padre
    const aviso = wrapper.find('.bloque-aviso-bloqueado');
    expect(aviso.exists()).toBe(true);
    expect(aviso.text()).toContain('Asociada al entregable padre');
    expect(aviso.text()).toContain('Indaga mediante métodos científicos');
    expect(aviso.text()).toContain('No admite una competencia individual');
  });

  it('al continuar con la creación bajo un padre con competencia, el payload no contiene competenciaId', async () => {
    const padreConCompetencia: ContextoPadreEntregable = {
      id: 'padre-1',
      nombre: 'Cuarta evaluación',
      nivelHijo: 2,
      competenciaId: 'comp-1',
      competenciaNombre: 'Indaga mediante métodos científicos',
    };

    const wrapper = mount(EntregableFormulario, {
      props: {
        valoresIniciales: null,
        cursoNombre: 'Biología',
        seccionNombre: '1A',
        periodoNombre: 'Bimestre 2',
        modo: 'crear',
        padre: padreConCompetencia,
        competencias: competenciasPrueba,
        esHoja: true,
      },
    });

    await wrapper.get('#entregable-nombre').setValue('Subentregable Parte 1');
    await wrapper.get('#entregable-descripcion').setValue('Descripción de la primera parte');
    await wrapper.get('#entregable-peso').setValue('1');
    await wrapper.get('form').trigger('submit');

    const emitted = wrapper.emitted('continuar');
    expect(emitted).toBeTruthy();
    const payloadRecibido = emitted?.[0]?.[0] as DatosFormularioEntregable | undefined;
    expect(payloadRecibido).toMatchObject({
      nombre: 'Subentregable Parte 1',
      descripcion: 'Descripción de la primera parte',
      peso: 1,
    });
    expect(payloadRecibido?.competenciaId).toBeUndefined();
  });

  it('si el padre no tiene competencia asociada, el selector sí está disponible para el subentregable', async () => {
    const padreSinCompetencia: ContextoPadreEntregable = {
      id: 'padre-sin-comp',
      nombre: 'Evaluaciones varias',
      nivelHijo: 2,
      competenciaId: null,
    };

    const wrapper = mount(EntregableFormulario, {
      props: {
        valoresIniciales: null,
        cursoNombre: 'Biología',
        seccionNombre: '1A',
        periodoNombre: 'Bimestre 2',
        modo: 'crear',
        padre: padreSinCompetencia,
        competencias: competenciasPrueba,
        esHoja: true,
      },
    });

    expect(wrapper.find('#entregable-competencia').exists()).toBe(true);
    expect(wrapper.find('.bloque-aviso-bloqueado').exists()).toBe(false);

    await wrapper.get('#entregable-nombre').setValue('Evaluación con competencia');
    await wrapper.get('#entregable-descripcion').setValue('Descripción de prueba');
    await wrapper.get('#entregable-peso').setValue('2');
    await wrapper.get('#entregable-competencia').setValue('comp-2');
    await wrapper.get('form').trigger('submit');

    const emitted = wrapper.emitted('continuar');
    expect(emitted).toBeTruthy();
    const payloadRecibido = emitted?.[0]?.[0] as DatosFormularioEntregable | undefined;
    expect(payloadRecibido).toMatchObject({
      nombre: 'Evaluación con competencia',
      competenciaId: 'comp-2',
      peso: 2,
    });
  });

  it('al editar un subentregable cuyo padre tiene competencia, se bloquea la competencia y se envía null al guardar', async () => {
    const padreConCompetencia: ContextoPadreEntregable = {
      id: 'padre-1',
      nombre: 'Cuarta evaluación',
      nivelHijo: 2,
      competenciaId: 'comp-1',
      competenciaNombre: 'Indaga mediante métodos científicos',
    };

    const wrapper = mount(EntregableFormulario, {
      props: {
        valoresIniciales: {
          nombre: 'Hijo existente',
          descripcion: 'Descripción existente',
          fechaLimite: null,
          peso: 1,
          competenciaId: null,
        },
        cursoNombre: 'Biología',
        seccionNombre: '1A',
        periodoNombre: 'Bimestre 2',
        modo: 'editar',
        padre: padreConCompetencia,
        competencias: competenciasPrueba,
        esHoja: true,
      },
    });

    expect(wrapper.find('#entregable-competencia').exists()).toBe(false);
    expect(wrapper.find('.bloque-aviso-bloqueado').exists()).toBe(true);

    await wrapper.get('form').trigger('submit');

    const emitted = wrapper.emitted('guardar');
    expect(emitted).toBeTruthy();
    const payloadEdicion = emitted?.[0]?.[0] as EditarEntregablePayload | undefined;
    expect(payloadEdicion?.competenciaId).toBeNull();
  });

  it('al editar un nodo padre compuesto, no permite asignar competencia al padre e indica que solo corresponde a hojas', async () => {
    const wrapper = mount(EntregableFormulario, {
      props: {
        valoresIniciales: {
          nombre: 'Padre compuesto',
          descripcion: 'Descripción del padre',
          fechaLimite: null,
          peso: 1,
          competenciaId: null,
        },
        cursoNombre: 'Biología',
        seccionNombre: '1A',
        periodoNombre: 'Bimestre 2',
        modo: 'editar',
        padre: null,
        competencias: competenciasPrueba,
        esHoja: false,
      },
    });

    expect(wrapper.find('#entregable-competencia').exists()).toBe(false);
    expect(wrapper.text()).toContain('solo pueden asociarse a entregables hoja');

    await wrapper.get('form').trigger('submit');
    const emitted = wrapper.emitted('guardar');
    expect(emitted).toBeTruthy();
  });
});
