import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregableTarjeta from '../components/entregables/EntregableTarjeta.vue';
import { entregablesApiService } from '../services/entregablesApiService';
import { http } from '@/shared/api/http';
import type { CompetenciaCurso, Entregable } from '../types/Entregable';
import {
  mapearCreacionEntregableApi,
  mapearEdicionEntregableApi,
} from '../utils/entregablesApiMapper';

const competenciasPrueba: CompetenciaCurso[] = [
  {
    id: 'comp-1',
    nombre: 'Indaga mediante métodos científicos',
    descripcion: 'Problematiza situaciones',
    areaCurricularId: 'area-ciencias',
    ciclo: 'VI',
  },
  {
    id: 'comp-2',
    nombre: 'Explica el mundo físico basándose en conocimientos científicos',
    descripcion: 'Comprende y usa conocimientos sobre los seres vivos',
    areaCurricularId: 'area-ciencias',
    ciclo: 'VI',
  },
];

describe('AC-H09 y AC-H10: Asociación de competencias a entregables', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn<() => void>();
    HTMLDialogElement.prototype.close = vi.fn<() => void>();
  });

  describe('EntregableFormulario con competencias', () => {
    it('muestra el selector de competencias cuando es hoja y existen competencias disponibles', () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          valoresIniciales: null,
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      const grupo = wrapper.find('#entregable-competencias');
      expect(grupo.exists()).toBe(true);

      const opciones = grupo.findAll('.opcion-competencia');
      expect(opciones.map((opcion) => opcion.text())).toEqual(
        competenciasPrueba.map(({ nombre }) => nombre),
      );
      expect(grupo.text()).toContain('Sin competencia asociada');
    });

    it('no muestra el selector cuando no es hoja e indica que las competencias solo corresponden a hojas', () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          valoresIniciales: null,
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: false,
          competencias: competenciasPrueba,
        },
      });

      expect(wrapper.find('#entregable-competencias').exists()).toBe(false);
      expect(wrapper.text()).toContain('solo pueden asociarse a entregables hoja');
    });

    it('emite competenciaId al guardar la creación de un entregable hoja', async () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          valoresIniciales: null,
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      await wrapper.find('#entregable-nombre').setValue('Práctica Calificada');
      await wrapper.find('#entregable-descripcion').setValue('Resolver la guía de ejercicios');
      await wrapper.find('input[value="comp-1"]').setValue(true);

      await wrapper.find('form').trigger('submit');

      const emitido = wrapper.emitted('continuar');
      expect(emitido).toBeTruthy();
      expect(emitido![0]![0]).toMatchObject({
        nombre: 'Práctica Calificada',
        descripcion: 'Resolver la guía de ejercicios',
        competenciaId: 'comp-1',
        competenciasIds: ['comp-1'],
      });
    });

    it('permite elegir varias competencias y las envía una sola vez en el orden del currículo', async () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          valoresIniciales: null,
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      await wrapper.find('#entregable-nombre').setValue('Examen parcial');
      await wrapper.find('#entregable-descripcion').setValue('Evalúa la unidad');
      await wrapper.find('input[value="comp-2"]').setValue(true);
      await wrapper.find('input[value="comp-1"]').setValue(true);
      expect(wrapper.text()).toContain('2 competencias elegidas');
      await wrapper.find('form').trigger('submit');

      expect(wrapper.emitted('continuar')![0]![0]).toMatchObject({
        competenciaId: 'comp-1',
        competenciasIds: ['comp-1', 'comp-2'],
      });
    });

    it('al editar marca todas las competencias asociadas y permite quitar una', async () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          modo: 'editar',
          valoresIniciales: {
            nombre: 'Examen parcial',
            descripcion: 'Evalúa la unidad',
            fechaLimite: null,
            peso: 1,
            competenciaId: 'comp-1',
            competenciasIds: ['comp-1', 'comp-2'],
          },
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      const casillas = wrapper.findAll<HTMLInputElement>('input[name="entregable-competencias"]');
      expect(casillas.map(({ element }) => element.checked)).toEqual([true, true]);
      await casillas[0]!.setValue(false);
      await wrapper.find('form').trigger('submit');

      expect(wrapper.emitted('guardar')![0]![0]).toMatchObject({
        competenciaId: 'comp-2',
        competenciasIds: ['comp-2'],
      });
    });

    it('emite competenciaId modificado al editar un entregable hoja', async () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          modo: 'editar',
          valoresIniciales: {
            nombre: 'Entregable Original',
            descripcion: 'Descripción original',
            fechaLimite: null,
            peso: 1,
            competenciaId: 'comp-1',
          },
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      const anterior = wrapper.get<HTMLInputElement>('input[value="comp-1"]');
      expect(anterior.element.checked).toBe(true);

      await anterior.setValue(false);
      await wrapper.get('input[value="comp-2"]').setValue(true);
      await wrapper.find('form').trigger('submit');

      const emitido = wrapper.emitted('guardar');
      expect(emitido).toBeTruthy();
      expect(emitido![0]![0]).toMatchObject({
        nombre: 'Entregable Original',
        descripcion: 'Descripción original',
        competenciaId: 'comp-2',
      });
    });

    it('emite competenciaId null al desvincular competencia de una hoja', async () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          modo: 'editar',
          valoresIniciales: {
            nombre: 'Entregable Original',
            descripcion: 'Descripción original',
            fechaLimite: null,
            peso: 1,
            competenciaId: 'comp-1',
          },
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      await wrapper.get('input[value="comp-1"]').setValue(false);
      await wrapper.find('form').trigger('submit');

      const emitido = wrapper.emitted('guardar');
      expect(emitido).toBeTruthy();
      expect(emitido![0]![0]).toMatchObject({
        nombre: 'Entregable Original',
        descripcion: 'Descripción original',
        competenciaId: null,
      });
    });

    it('omite competenciaId en edicion si no se modifico', async () => {
      const wrapper = mount(EntregableFormulario, {
        props: {
          modo: 'editar',
          valoresIniciales: {
            nombre: 'Entregable Original',
            descripcion: 'Descripción original',
            fechaLimite: null,
            peso: 1,
            competenciaId: 'comp-1',
          },
          cursoNombre: 'Biología',
          seccionNombre: '5A',
          periodoNombre: 'Periodo 1',
          esHoja: true,
          competencias: competenciasPrueba,
        },
      });

      await wrapper.find('#entregable-nombre').setValue('Nombre Nuevo');
      await wrapper.find('form').trigger('submit');

      const emitido = wrapper.emitted('guardar');
      expect(emitido).toBeTruthy();
      expect(emitido![0]![0]).toEqual({
        nombre: 'Nombre Nuevo',
        descripcion: 'Descripción original',
        fechaLimite: null,
      });
    });
  });

  describe('EntregableTarjeta con badge de competencia', () => {
    const entregableBase: Entregable = {
      id: 'entregable-1',
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      entregablePadreId: null,
      nombre: 'Examen de Unidad',
      descripcion: 'Evaluación individual',
      fechaLimite: '2026-11-20',
      peso: 30,
      estado: 'BORRADOR',
    };

    it('renderiza badge y nombre de competencia cuando entregable tiene competenciaId', () => {
      const wrapper = mount(EntregableTarjeta, {
        props: {
          entregable: { ...entregableBase, competenciaId: 'comp-1' },
          competenciaNombre: 'Indaga mediante métodos científicos',
        },
      });

      const badge = wrapper.find('.detalle-competencia');
      expect(badge.exists()).toBe(true);
      expect(badge.text()).toContain('Indaga mediante métodos científicos');
    });

    it('no renderiza badge de competencia si entregable no tiene competenciaId', () => {
      const wrapper = mount(EntregableTarjeta, {
        props: {
          entregable: { ...entregableBase, competenciaId: null },
        },
      });

      expect(wrapper.find('.detalle-competencia').exists()).toBe(false);
    });
  });

  describe('Servicio y Mappers API de competencias', () => {
    it('listarCompetenciasPorAsignacion consulta endpoint HTTP y mapea DTO', async () => {
      const getSpy = vi.spyOn(http, 'get').mockResolvedValueOnce({
        data: [
          {
            id: 'c1',
            nombre: 'Competencia 1',
            descripcion: 'Desc 1',
            areaCurricularId: 'area-1',
            ciclo: 'VI',
          },
        ],
      });

      const resultado = await entregablesApiService.listarCompetenciasPorAsignacion('asig-123');

      expect(getSpy).toHaveBeenCalledWith('/entregable/asignacion/asig-123/competencias');
      expect(resultado).toHaveLength(1);
      expect(resultado[0]!.id).toBe('c1');
      expect(resultado[0]!.nombre).toBe('Competencia 1');
    });

    it('mapearCreacionEntregableApi incluye competenciaId si está definido', () => {
      const dto = mapearCreacionEntregableApi(
        {
          asignacionCursoId: 'asig-1',
          periodoAcademicoId: 'per-1',
          entregablePadreId: null,
          nombre: 'Tarea',
          descripcion: 'Descripción',
          fechaLimite: null,
          peso: 10,
          competenciaId: 'comp-1',
        },
        'BORRADOR',
      );

      expect(dto.competenciaId).toBe('comp-1');
    });

    it('mapearEdicionEntregableApi incluye competenciaId si está presente en el payload', () => {
      const dto = mapearEdicionEntregableApi({
        nombre: 'Tarea Modificada',
        descripcion: 'Descripción',
        fechaLimite: null,
        competenciaId: 'comp-2',
      });

      expect(dto.competenciaId).toBe('comp-2');
    });
  });
});
