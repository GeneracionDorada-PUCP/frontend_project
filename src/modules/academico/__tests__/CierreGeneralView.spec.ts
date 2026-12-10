import { flushPromises, mount } from '@vue/test-utils';
import { AxiosError, AxiosHeaders } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cierreGeneralService } from '../services/cierreGeneralService';
import { libretaNotasService } from '../services/libretaNotasService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { FilaCierreGeneral, VerificacionCierreGeneral } from '../types/CierreGeneral';
import CierreGeneralView from '../views/CierreGeneralView.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';

function fila(extra: Partial<FilaCierreGeneral> = {}): FilaCierreGeneral {
  return {
    asignacionCursoId: 'a1',
    curso: 'Biología',
    grado: '3.º',
    seccion: 'A',
    docente: 'Ana Torres',
    configuracion: 'CONFIGURADA',
    observaciones: [],
    estadoFinalizacion: 'FINALIZADO',
    bloquea: false,
    motivo: null,
    detalleBloqueos: [],
    ...extra,
  };
}

function verificacion(extra: Partial<VerificacionCierreGeneral> = {}): VerificacionCierreGeneral {
  return {
    periodoAcademicoId: 'p1',
    anioEscolarId: 'anio',
    anio: 2026,
    orden: 1,
    estado: 'ABIERTO',
    fechaCierre: null,
    puedeCerrar: true,
    asignaciones: [fila()],
    resumen: { total: 1, finalizadas: 1, enProceso: 0, noEvaluables: 0, incompletas: 0 },
    ...extra,
    bloqueosAnuales: extra.bloqueosAnuales ?? [],
  };
}

const bloqueada = verificacion({
  puedeCerrar: false,
  asignaciones: [
    fila(),
    fila({
      asignacionCursoId: 'a2',
      curso: 'Física',
      estadoFinalizacion: 'EN_PROCESO',
      bloquea: true,
      motivo: 'El docente aún no finaliza el curso',
    }),
  ],
  resumen: { total: 2, finalizadas: 1, enProceso: 1, noEvaluables: 0, incompletas: 0 },
});

async function montar(respuesta: VerificacionCierreGeneral) {
  vi.spyOn(libretaNotasService, 'listarAnios').mockResolvedValue([
    { id: 'anio', anio: 2026, estado: 'ACTIVO' },
  ]);
  vi.spyOn(libretaNotasService, 'listarSecciones').mockResolvedValue([]);
  vi.spyOn(periodoAcademicoService, 'listarPeriodos').mockResolvedValue([
    { id: 'p1', anioEscolarId: 'anio', orden: 1, estado: respuesta.estado, fechaInicio: '', fechaFin: '' },
    {
      id: 'p2',
      anioEscolarId: 'anio',
      orden: 2,
      estado: 'POR_ABRIR',
      fechaInicio: '',
      fechaFin: '',
    },
  ]);
  vi.spyOn(cierreGeneralService, 'verificar').mockResolvedValue(respuesta);
  const wrapper = mount(CierreGeneralView, {
    global: {
      stubs: {
        teleport: true,
        LibretaConsulta: { template: '<div class="libreta-stub" />' },
        BaseModalConfirmacion: {
          props: ['modelValue'],
          emits: ['confirmar'],
          template:
            '<button v-if="modelValue" class="confirmar-stub" type="button" @click="$emit(\'confirmar\')" />',
        },
      },
    },
  });
  await flushPromises();
  return wrapper;
}

function botonCerrar(wrapper: Awaited<ReturnType<typeof montar>>) {
  return wrapper.findAll('button').find((b) => b.text().includes('Cerrar bimestre'));
}

describe('Cierre general del Director', () => {
  it('ofrece abrir B2 tras cerrar B1 y solicita confirmación', async () => {
    const abrir = vi.spyOn(cierreGeneralService, 'abrir').mockResolvedValue();
    const wrapper = await montar(verificacion({ estado: 'CERRADO' }));
    const boton = wrapper.findAll('button').find(b => b.text().startsWith('Abrir '));
    expect(boton).toBeDefined();
    await boton!.trigger('click');
    expect(abrir).not.toHaveBeenCalled();
    await wrapper.find('.confirmar-stub').trigger('click');
    await flushPromises();
    expect(abrir).toHaveBeenCalledWith('p2');
  });

  it('no ofrece apertura mientras B1 siga abierto', async () => {
    const wrapper = await montar(verificacion());
    expect(wrapper.findAll('button').some(b => b.text().includes('Abrir Bimestre'))).toBe(false);
  });
  beforeEach(() => setActivePinia(createPinia()));
  afterEach(() => vi.restoreAllMocks());

  it('muestra qué cursos faltan y no permite cerrar', async () => {
    const wrapper = await montar(bloqueada);

    expect(wrapper.text()).toContain('Física');
    expect(wrapper.text()).toContain('El docente debe finalizar su curso');
    expect(botonCerrar(wrapper)!.attributes('disabled')).toBeDefined();
    expect(wrapper.find('[aria-label="Cursos del bimestre"] tbody tr').text()).toContain('Física');
  });

  it('agrupa las validaciones anuales por causa, area y competencia', async () => {
    const wrapper = await montar(verificacion({
      bloqueosAnuales: [
        {
          matriculaId: 'mat-1',
          estudiante: 'Ana Perez',
          grado: '5to',
          seccion: 'A',
          area: 'Matematica',
          competencia: 'Resuelve problemas de cantidad',
          bloqueos: ['RESULTADO_CALIFICADO_SIN_NIVEL: periodo 4', 'COBERTURA_ANUAL_INSUFICIENTE'],
        },
        {
          matriculaId: 'mat-2',
          estudiante: 'Luis Diaz',
          grado: '5to',
          seccion: 'A',
          area: 'Matematica',
          competencia: 'Resuelve problemas de cantidad',
          bloqueos: ['RESULTADO_CALIFICADO_SIN_NIVEL: periodo 4'],
        },
      ],
    }));

    expect(wrapper.text()).toContain('Resultado sin nivel de logro');
    expect(wrapper.text()).toContain('Cobertura anual insuficiente');
    const kpis = wrapper.findAll('.cierre-general__bloqueo-kpi').map((kpi) => kpi.text());
    expect(kpis).toContain('2resultados sin nivel');
    expect(kpis).toContain('1coberturas insuficientes');
    expect(wrapper.text()).toContain('Ana Perez');
    expect(wrapper.text()).toContain('Luis Diaz');
  });

  it('muestra nombres en el detalle sin publicar identificadores en la tabla', async () => {
    const wrapper = await montar(
      verificacion({
        asignaciones: [
          fila({
            bloquea: true,
            estadoFinalizacion: 'EN_PROCESO',
            motivo: 'El docente aún no finaliza el curso',
            detalleBloqueos: [
              {
                matriculaId: 'mat-1',
                estudiante: 'Ana Pérez',
                competenciaId: 'comp-1',
                competencia: 'Gestiona datos',
                estado: 'PENDIENTE',
                entregables: [{ id: 'ent-1', titulo: 'Informe' }],
              },
            ],
          }),
        ],
      }),
    );

    expect(wrapper.text()).not.toContain('mat-1');
    expect(wrapper.text()).not.toContain('comp-1');
    await wrapper.find('[aria-label="Cursos del bimestre"] button').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Ana Pérez');
    expect(wrapper.text()).toContain('Gestiona datos');
    expect(wrapper.text()).toContain('Informe');
    expect(wrapper.text()).not.toContain('(ent-1)');
  });

  it('cierra el bimestre seleccionado tras confirmar', async () => {
    const cerrar = vi
      .spyOn(cierreGeneralService, 'cerrar')
      .mockResolvedValue(verificacion({ estado: 'CERRADO', fechaCierre: '2026-05-30T12:00:00Z' }));
    const wrapper = await montar(verificacion());

    await botonCerrar(wrapper)!.trigger('click');
    await wrapper.get('.confirmar-stub').trigger('click');
    await flushPromises();

    expect(cerrar).toHaveBeenCalledWith('p1');
    expect(wrapper.text()).toContain('Cerrado');
    expect(botonCerrar(wrapper)).toBeUndefined();
  });

  it('si algo cambió, muestra los faltantes que devuelve el backend', async () => {
    vi.spyOn(cierreGeneralService, 'cerrar').mockRejectedValue(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          statusCode: 409,
          message: 'No se puede cerrar el bimestre: 1 curso(s) impiden el cierre.',
          codigo: 'CIERRE_GENERAL_BLOQUEADO',
          detalle: bloqueada,
        },
      }),
    );
    const wrapper = await montar(verificacion());

    await botonCerrar(wrapper)!.trigger('click');
    await wrapper.get('.confirmar-stub').trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('1 curso(s) impiden el cierre');
    expect(wrapper.text()).toContain('Física');
  });

  it('un curso no evaluable no aparece como faltante', async () => {
    const wrapper = await montar(
      verificacion({
        asignaciones: [fila({ configuracion: 'NO_EVALUABLE', estadoFinalizacion: 'EN_PROCESO' })],
      }),
    );

    expect(wrapper.text()).toContain('No evaluable');
    expect(botonCerrar(wrapper)!.attributes('disabled')).toBeUndefined();
  });

  it('filtra la consulta por sección y docente sin habilitar el cierre global', async () => {
    const wrapper = await montar(verificacion({
      puedeCerrar: false,
      asignaciones: [
        fila({ grado: '5.º', seccion: 'A', docente: 'Ana Torres' }),
        fila({ asignacionCursoId: 'a2', curso: 'Física', grado: '4.º', seccion: 'A', docente: 'Luis Pérez', estadoFinalizacion: 'EN_PROCESO', bloquea: true }),
      ],
    }));
    const seccion = wrapper.findAllComponents(BaseSelect).find(s => s.props('etiqueta') === 'Sección')!;
    seccion.vm.$emit('update:modelValue', '5.º · A');
    await flushPromises();
    const tablas = wrapper.findAll('[aria-label="Cursos del bimestre"]');
    expect(tablas).toHaveLength(1);
    expect(tablas[0]!.text()).toContain('Biología');
    expect(tablas[0]!.text()).not.toContain('Física');
    expect(botonCerrar(wrapper)!.attributes('disabled')).toBeDefined();
    const docente = wrapper.findAllComponents(BaseSelect).find(s => s.props('etiqueta') === 'Docente')!;
    docente.vm.$emit('update:modelValue', 'Luis Pérez');
    await flushPromises();
    expect(wrapper.text()).toContain('No hay asignaciones que coincidan');
    expect(cierreGeneralService.verificar).toHaveBeenLastCalledWith('p1');
  });

  it('todas las asignaciones finalizadas no habilitan el cierre si el backend lo deniega', async () => {
    const wrapper = await montar(verificacion({ puedeCerrar: false, asignaciones: [fila({ bloquea: true })] }));
    expect(wrapper.text()).toContain('consolidación oficial por revisar');
    expect(botonCerrar(wrapper)!.attributes('disabled')).toBeDefined();
  });

  it('habilita cerrar exclusivamente cuando el periodo cumple todos los requisitos', async () => {
    const wrapper = await montar(verificacion());
    expect(wrapper.text()).toContain('Todos los requisitos están completos. Ya puedes cerrar el bimestre.');
    expect(wrapper.text()).not.toContain('backend');
    expect(botonCerrar(wrapper)!.attributes('disabled')).toBeUndefined();
  });

  it('un bimestre por abrir no se puede cerrar', async () => {
    const wrapper = await montar(verificacion({ estado: 'POR_ABRIR', puedeCerrar: false }));

    expect(wrapper.text()).toContain('aún no está abierto');
    expect(botonCerrar(wrapper)).toBeUndefined();
  });

  it('la pestaña Libreta abre la consulta de libretas', async () => {
    const wrapper = await montar(verificacion());

    const pestanaLibreta = wrapper
      .findAll('[role="tab"]')
      .find((pestana) => pestana.text().includes('Libreta'));
    expect(pestanaLibreta).toBeDefined();
    await pestanaLibreta!.trigger('click');

    expect(wrapper.find('.libreta-stub').exists()).toBe(true);
  });
});
