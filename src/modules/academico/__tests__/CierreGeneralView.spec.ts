import { flushPromises, mount } from '@vue/test-utils';
import { AxiosError, AxiosHeaders } from 'axios';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cierreGeneralService } from '../services/cierreGeneralService';
import { libretaNotasService } from '../services/libretaNotasService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { FilaCierreGeneral, VerificacionCierreGeneral } from '../types/CierreGeneral';
import CierreGeneralView from '../views/CierreGeneralView.vue';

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
    { id: 'p1', anioEscolarId: 'anio', orden: 1, estado: 'ABIERTO', fechaInicio: '', fechaFin: '' },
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
  beforeEach(() => setActivePinia(createPinia()));
  afterEach(() => vi.restoreAllMocks());

  it('muestra qué cursos faltan y no permite cerrar', async () => {
    const wrapper = await montar(bloqueada);

    expect(wrapper.text()).toContain('Física');
    expect(wrapper.text()).toContain('El docente aún no finaliza el curso');
    expect(botonCerrar(wrapper)!.attributes('disabled')).toBeDefined();
    expect(wrapper.findAll('tbody tr')[0]!.text()).toContain('Física');
  });

  it('muestra matrícula, competencia y entregable de los resultados pendientes', async () => {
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

    expect(wrapper.text()).toContain('Matrícula mat-1');
    expect(wrapper.text()).toContain('Gestiona datos (comp-1)');
    expect(wrapper.text()).toContain('Informe (ent-1)');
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

  it('un bimestre por abrir no se puede cerrar', async () => {
    const wrapper = await montar(verificacion({ estado: 'POR_ABRIR', puedeCerrar: false }));

    expect(wrapper.text()).toContain('aún no está abierto');
    expect(botonCerrar(wrapper)).toBeUndefined();
  });

  it('la pestaña Libreta abre la consulta de libretas', async () => {
    const wrapper = await montar(verificacion());

    const pestanaLibreta = wrapper
      .findAll('.cierre-general__pestana')
      .find((pestana) => pestana.text().includes('Libreta'));
    expect(pestanaLibreta).toBeDefined();
    await pestanaLibreta!.trigger('click');

    expect(wrapper.find('.libreta-stub').exists()).toBe(true);
  });
});
