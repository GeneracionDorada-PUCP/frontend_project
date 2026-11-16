import { flushPromises, mount } from '@vue/test-utils';
import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FinalizacionCursoPanel from '../components/FinalizacionCursoPanel.vue';
import { http } from '@/shared/api/http';
import type { ResumenCursoNotas } from '../types/EvaluacionesNotas';
import type {
  ValidacionFinalizacion,
  VerificacionFinalizacionCurso,
} from '../types/FinalizacionCurso';

const RUTA = '/asignaciones-curso/asig-1/periodos/per-1';

const validacionBloqueada: ValidacionFinalizacion = {
  puedeFinalizar: false,
  esEvaluable: true,
  estadoConfiguracion: 'CONFIGURADA',
  motivos: [
    {
      codigo: 'COMPETENCIA_SIN_HOJAS',
      competencia: 'Gestiona datos',
      mensaje:
        'La competencia "Gestiona datos" no tiene entregables hoja asociados en este bimestre. ' +
        'Agrega al menos uno antes de finalizar el curso.',
    },
    {
      codigo: 'NOTA_PENDIENTE',
      estudiante: 'Pérez Soto, Ana',
      competencia: 'Resuelve problemas',
      hojas: ['Práctica 1'],
      mensaje: 'Pérez Soto, Ana tiene notas pendientes en "Resuelve problemas": "Práctica 1".',
    },
  ],
  resumen: {
    estudiantes: 2,
    competencias: 2,
    resultados: 2,
    calificados: 1,
    exonerados: 0,
    pendientes: 1,
    noVerificables: 0,
  },
};

function verificacion(
  extra: Partial<VerificacionFinalizacionCurso> = {},
): VerificacionFinalizacionCurso {
  return {
    asignacionCursoId: 'asig-1',
    periodoAcademicoId: 'per-1',
    anioEscolarId: 'anio-1',
    estado: 'EN_PROCESO',
    finalizadoPorId: null,
    fechaFinalizacion: null,
    periodoEstado: 'ABIERTO',
    competencias: [],
    validacion: { ...validacionBloqueada, puedeFinalizar: true, motivos: [] },
    ...extra,
  };
}

const ConfirmacionStub = {
  emits: ['confirmar'],
  template: '<button class="confirmar-stub" type="button" @click="$emit(\'confirmar\')" />',
};

async function montar() {
  const wrapper = mount(FinalizacionCursoPanel, {
    props: {
      asignacionCursoId: 'asig-1',
      periodoAcademicoId: 'per-1',
      periodoNombre: 'Periodo 1',
      curso: {} as ResumenCursoNotas,
    },
    global: { stubs: { ConfirmarCierreCursoModal: ConfirmacionStub } },
  });
  await flushPromises();
  return wrapper;
}

function botonFinalizar(wrapper: Awaited<ReturnType<typeof montar>>) {
  return wrapper.findAll('button').find((boton) => boton.text().includes('Finalizar curso'))!;
}

describe('FinalizacionCursoPanel', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it('muestra los motivos agrupados y no permite finalizar con faltantes', async () => {
    const get = vi
      .spyOn(http, 'get')
      .mockResolvedValue({ data: verificacion({ validacion: validacionBloqueada }) });

    const wrapper = await montar();

    expect(get).toHaveBeenCalledWith(`${RUTA}/validacion-finalizacion`);
    expect(wrapper.text()).toContain('En proceso');
    expect(wrapper.text()).toContain('Competencias sin entregables (1)');
    expect(wrapper.text()).toContain('no tiene entregables hoja asociados en este bimestre');
    expect(wrapper.text()).toContain('Pérez Soto, Ana tiene notas pendientes');
    expect(botonFinalizar(wrapper).attributes('disabled')).toBeDefined();
  });

  it('marca una competencia como no trabajada en el periodo y actualiza su estado', async () => {
    const respuesta = verificacion({
      competencias: [{ id: 'c1', nombre: 'Gestiona datos', noTrabajada: false }],
    });
    const get = vi
      .spyOn(http, 'get')
      .mockResolvedValueOnce({ data: respuesta })
      .mockResolvedValueOnce({
        data: verificacion({
          competencias: [{ id: 'c1', nombre: 'Gestiona datos', noTrabajada: true }],
        }),
      });
    const post = vi.spyOn(http, 'post').mockResolvedValue({ data: { matriculas: 1 } });

    const wrapper = await montar();
    const boton = wrapper
      .findAll('button')
      .find((item) => item.text().includes('Marcar como no trabajada'))!;
    await boton.trigger('click');
    await flushPromises();

    expect(post).toHaveBeenCalledWith(`${RUTA}/competencias/c1/no-trabajada`);
    expect(get).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).toContain('No trabajada');
  });

  it('finaliza tras confirmar y avisa a la vista que el curso quedó finalizado', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({ data: verificacion() });
    const post = vi.spyOn(http, 'post').mockResolvedValue({
      data: { ...verificacion(), estado: 'FINALIZADO', fechaFinalizacion: '2026-10-31T15:00:00Z' },
    });

    const wrapper = await montar();
    expect(botonFinalizar(wrapper).attributes('disabled')).toBeUndefined();
    await wrapper.get('.confirmar-stub').trigger('click');
    await flushPromises();

    expect(post).toHaveBeenCalledWith(`${RUTA}/finalizar`);
    expect(wrapper.text()).toContain('Finalizado');
    expect(wrapper.text()).toContain('El curso quedó finalizado para el Periodo 1');
    expect(wrapper.emitted('estado')?.slice(-1)[0]).toEqual(['FINALIZADO']);
    expect(wrapper.findAll('button').some((b) => b.text().includes('Finalizar curso'))).toBe(false);
  });

  it('muestra los motivos que devuelve el backend si la finalización se bloquea', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({ data: verificacion() });
    vi.spyOn(http, 'post').mockRejectedValue(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          statusCode: 409,
          message: 'No se puede finalizar el curso todavía.',
          codigo: 'FINALIZACION_BLOQUEADA',
          detalle: validacionBloqueada,
        },
      }),
    );

    const wrapper = await montar();
    await wrapper.get('.confirmar-stub').trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Aún no puedes finalizar el curso');
    expect(wrapper.text()).toContain('Notas pendientes (1)');
    expect(wrapper.emitted('estado')?.slice(-1)[0]).toEqual(['EN_PROCESO']);
  });

  it('un curso ya finalizado se muestra en solo lectura', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: verificacion({
        estado: 'FINALIZADO',
        validacion: null,
        fechaFinalizacion: '2026-10-30T12:00:00Z',
      }),
    });

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Este curso ya está finalizado para el bimestre');
    expect(wrapper.findAll('button').some((b) => b.text().includes('Finalizar curso'))).toBe(false);
    expect(wrapper.emitted('estado')?.[0]).toEqual(['FINALIZADO']);
  });
});
