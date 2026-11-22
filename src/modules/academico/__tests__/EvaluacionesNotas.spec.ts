import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { entregablesApiService } from '../services/entregablesApiService';
import { consolidacionNotasService } from '../services/consolidacionNotasService';
import { evaluacionesNotasService } from '../services/evaluacionesNotasService';
import { finalizacionCursoService } from '../services/finalizacionCursoService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import { libretaNotasService } from '../services/libretaNotasService';
import type { AsignacionDocenteApiDto, PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type { HojaCursoNotas, ResumenCursoNotas } from '../types/EvaluacionesNotas';
import type {
  ValidacionFinalizacion,
  VerificacionFinalizacionCurso,
} from '../types/FinalizacionCurso';
import CalificacionesView from '../views/CalificacionesView.vue';
import { filtrarAniosEvaluaciones } from '../stores/evaluacionesNotasStore';

const periodos: PeriodoAcademicoApiDto[] = [
  {
    id: 'p1',
    anioEscolarId: 'anio',
    orden: 1,
    estado: 'CERRADO',
    fechaInicio: '2026-03-01',
    fechaFin: '2026-05-01',
  },
  {
    id: 'p2',
    anioEscolarId: 'anio',
    orden: 2,
    estado: 'CERRADO',
    fechaInicio: '2026-05-02',
    fechaFin: '2026-07-01',
  },
  {
    id: 'p3',
    anioEscolarId: 'anio',
    orden: 3,
    estado: 'CERRADO',
    fechaInicio: '2026-07-02',
    fechaFin: '2026-09-01',
  },
  {
    id: 'p4',
    anioEscolarId: 'anio',
    orden: 4,
    estado: 'ABIERTO',
    fechaInicio: '2026-09-02',
    fechaFin: '2026-12-01',
  },
];

function curso(extra: Partial<ResumenCursoNotas> = {}): ResumenCursoNotas {
  return {
    asignacionCursoId: 'a1',
    curso: 'Biología',
    areaCurricular: 'Ciencia y Tecnología',
    docente: 'Sebastián Ramos',
    grado: '3.º Secundaria',
    seccion: 'A',
    anioEscolarId: 'anio',
    anio: 2026,
    periodoAcademicoId: 'p4',
    periodoOrden: 4,
    periodoEstado: 'ABIERTO',
    estudiantes: 30,
    entregablesHoja: 12,
    entregablesBorrador: 0,
    entregablesCompletos: 10,
    estudiantesCompletos: 28,
    registrosCalificados: 324,
    registrosExigidos: 360,
    exonerados: 0,
    porcentaje: 90,
    estadoFinalizacion: 'EN_PROCESO',
    fechaFinalizacion: null,
    ...extra,
  };
}

const completo = {
  entregablesCompletos: 12,
  estudiantesCompletos: 30,
  registrosCalificados: 360,
  porcentaje: 100,
};

function validacion(extra: Partial<ValidacionFinalizacion> = {}): ValidacionFinalizacion {
  return {
    puedeFinalizar: true,
    esEvaluable: true,
    estadoConfiguracion: 'CONFIGURADA',
    motivos: [],
    resumen: {
      estudiantes: 30,
      competencias: 3,
      resultados: 90,
      calificados: 90,
      exonerados: 0,
      pendientes: 0,
      noVerificables: 0,
    },
    ...extra,
  };
}

function hoja(extra: Partial<HojaCursoNotas> = {}): HojaCursoNotas {
  return {
    id: 'h1',
    titulo: 'Actividad 1 — ADN',
    descripcion: null,
    estado: 'HABILITADO',
    fechaLimite: '2026-04-15',
    pesoComponente: 30,
    unidad: { id: 'u1', titulo: 'Unidad 1 — Genética', pesoComponente: 50 },
    competencia: { id: 'c1', nombre: 'Indaga mediante métodos científicos' },
    total: 30,
    calificados: 27,
    exonerados: 1,
    pendientes: 3,
    noVerificables: 0,
    ...extra,
  };
}

function preparar(cursos: ResumenCursoNotas[], validaciones: ValidacionFinalizacion | null = null) {
  vi.spyOn(evaluacionesNotasService, 'listarAnios').mockResolvedValue([
    { id: 'anio', anio: 2026, estado: 'ACTIVO' },
  ]);
  vi.spyOn(entregablesApiService, 'listarAsignaciones').mockResolvedValue([
    { anioEscolar: { id: 'anio', anio: 2026, estado: 'ACTIVO' } } as AsignacionDocenteApiDto,
  ]);
  vi.spyOn(periodoAcademicoService, 'listarPeriodos').mockResolvedValue(periodos);
  const resumir = vi.spyOn(evaluacionesNotasService, 'resumirCursos').mockResolvedValue(cursos);
  vi.spyOn(evaluacionesNotasService, 'listarHojas').mockResolvedValue([hoja()]);
  vi.spyOn(evaluacionesNotasService, 'consultarCobertura').mockRejectedValue(
    new Error('sin datos'),
  );
  const verificar = vi.spyOn(finalizacionCursoService, 'verificar').mockResolvedValue({
    estado: 'EN_PROCESO',
    periodoEstado: 'ABIERTO',
    validacion: validaciones,
  } as VerificacionFinalizacionCurso);
  const finalizar = vi.spyOn(finalizacionCursoService, 'finalizar');
  vi.spyOn(libretaNotasService, 'listarEstudiantes').mockResolvedValue([]);
  return { resumir, verificar, finalizar };
}

async function montar() {
  const wrapper = mount(CalificacionesView, {
    global: {
      stubs: {
        ConfirmarCierreCursoModal: {
          props: ['modelValue'],
          emits: ['confirmar'],
          template:
            '<button v-if="modelValue" class="confirmar-cierre" type="button" @click="$emit(\'confirmar\')" />',
        },
        ResultadosConsolidacionPanel: true,
      },
    },
  });
  await flushPromises();
  return wrapper;
}

function boton(wrapper: Awaited<ReturnType<typeof montar>>, texto: string) {
  return wrapper.findAll('button').find((item) => item.text().includes(texto));
}

describe('Evaluaciones y notas', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    vi.spyOn(consolidacionNotasService, 'previsualizar').mockRejectedValue(new Error('Sin respuesta'));
  });
  afterEach(() => vi.restoreAllMocks());

  it('resume el avance por curso en el bimestre abierto, sin un texto genérico', async () => {
    const { resumir } = preparar([curso()]);

    const wrapper = await montar();

    expect(resumir).toHaveBeenCalledWith('anio', 'p4');
    expect(wrapper.text()).toContain('Biología — 3.º Secundaria A');
    expect(wrapper.text()).toContain('Notas pendientes');
    expect(wrapper.text()).toContain('12 entregables creados');
    expect(wrapper.text()).toContain('10 de 12 entregables completos');
    expect(wrapper.text()).toContain('28 de 30 estudiantes sin pendientes');
    expect(wrapper.text()).toContain('90%');
    expect(boton(wrapper, 'Revisar y cerrar')).toBeUndefined();
  });

  it('con notas pendientes no consulta la validación de cierre', async () => {
    const { verificar } = preparar([curso()]);

    await montar();

    expect(verificar).not.toHaveBeenCalled();
  });

  it('no muestra "Faltan requisitos para cerrar" mientras la validación de cierre aún está cargando', async () => {
    const { verificar } = preparar([curso(completo)], validacion());
    let resolverVerificar!: (valor: VerificacionFinalizacionCurso) => void;
    verificar.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolverVerificar = resolve;
        }),
    );

    const wrapper = mount(CalificacionesView, {
      global: { stubs: { RouterLink: true } },
    });
    await flushPromises();

    expect(wrapper.text()).toContain('Cargando cursos asignados…');
    expect(wrapper.text()).not.toContain('Faltan requisitos para cerrar');

    resolverVerificar({
      estado: 'EN_PROCESO',
      periodoEstado: 'ABIERTO',
      validacion: validacion(),
    } as VerificacionFinalizacionCurso);
    await flushPromises();

    expect(wrapper.text()).toContain('Listo para cerrar');
    expect(boton(wrapper, 'Finalizar curso')?.attributes('disabled')).toBeUndefined();
  });

  it('abre el detalle para revisar el cierre cuando A4 confirma que se puede', async () => {
    preparar([curso(completo)], validacion());

    const wrapper = await montar();
    expect(wrapper.text()).toContain('Listo para cerrar');
    expect(boton(wrapper, 'Revisar cierre · etapa 1/2')).toBeDefined();
    expect(boton(wrapper, 'Cerrar notas')).toBeUndefined();
  });

  it('permite cerrar un curso sin entregables cuando A4 confirma que no requiere competencias', async () => {
    preparar(
      [
        curso({
          ...completo,
          entregablesHoja: 0,
          entregablesCompletos: 0,
          registrosCalificados: 0,
          registrosExigidos: 0,
        }),
      ],
      validacion({ resumen: { ...validacion().resumen, competencias: 0, resultados: 0 } }),
    );

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Listo para cerrar');
    expect(boton(wrapper, 'Revisar cierre')).toBeDefined();
    expect(wrapper.text()).not.toContain('Sin entregables');
  });

  it('con notas completas pero bloqueo de A4 no ofrece cerrar y explica el motivo', async () => {
    preparar(
      [curso(completo)],
      validacion({
        puedeFinalizar: false,
        motivos: [
          { codigo: 'COMPETENCIA_SIN_HOJAS', mensaje: 'La competencia "X" no tiene entregables.' },
        ],
      }),
    );

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Faltan requisitos para cerrar');
    expect(wrapper.text()).toContain('La competencia "X" no tiene entregables.');
    expect(boton(wrapper, 'Registrar notas · etapa 1/2')).toBeDefined();
    expect(wrapper.find('.tarjeta-curso__cierre-wrap').exists()).toBe(false);
  });

  it('con empates bimodal muestra mensaje general en la tarjeta sin listar nombres individuales de alumnos', async () => {
    preparar(
      [curso(completo)],
      validacion({
        puedeFinalizar: false,
        motivos: [
          {
            codigo: 'NOTA_PENDIENTE',
            estudiante: 'Alvarez Rosas, Belen',
            competencia: 'Indaga mediante métodos científicos',
            mensaje:
              'Alvarez Rosas, Belen no tiene resultado oficial o tiene un empate bimodal sin resolver en "Indaga mediante métodos científicos". Debe resolver el empate y validar la competencia en la fase colegiada antes de finalizar el curso.',
          },
        ],
      }),
    );

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Faltan requisitos para cerrar');
    expect(wrapper.text()).toContain(
      'Existen estudiantes con empates bimodal o competencias pendientes de resolución colegiada.',
    );
    expect(wrapper.text()).not.toContain('Alvarez Rosas, Belen');
  });

  it('un curso finalizado sin consolidación confirmada ofrece consolidar competencias', async () => {
    preparar([
      curso({
        ...completo,
        estadoFinalizacion: 'FINALIZADO',
        fechaFinalizacion: '2026-05-01T12:00:00Z',
      }),
    ]);

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Curso cerrado');
    expect(wrapper.text()).toContain('Cerrado el 01/05/2026');
    expect(boton(wrapper, 'Consolidar competencias')).toBeDefined();
    expect(boton(wrapper, 'Registrar notas')).toBeUndefined();
  });

  it('marca como completada la etapa de competencias cuando todas quedaron no trabajadas', async () => {
    preparar([
      curso({
        ...completo,
        estadoFinalizacion: 'FINALIZADO',
        fechaFinalizacion: '2026-05-01T12:00:00Z',
      }),
    ]);
    vi.mocked(consolidacionNotasService.previsualizar).mockResolvedValue({
      resultados: [{ estado: 'NO_TRABAJADA' }],
      cursosArea: [],
      contenidoAreaCompleto: true,
    } as never);

    const wrapper = await montar();

    expect(wrapper.text()).toContain('Etapa 2/2 completada');
    expect(boton(wrapper, 'Consolidar competencias')).toBeUndefined();
    expect(boton(wrapper, 'Ver resultados')).toBeDefined();
  });

  it('prioriza el periodo cerrado aunque los contenidos estén finalizados', async () => {
    preparar([curso({ ...completo, estadoFinalizacion: 'FINALIZADO', periodoEstado: 'CERRADO' })]);
    const wrapper = await montar();
    expect(wrapper.text()).toContain('Periodo cerrado');
    expect(boton(wrapper, 'Ver resultados')).toBeDefined();
    expect(boton(wrapper, 'Consolidar competencias')).toBeUndefined();
  });

  it('filtra por el bimestre elegido con los periodos reales del año', async () => {
    const { resumir } = preparar([curso()]);

    const wrapper = await montar();
    const selectores = wrapper.findAllComponents(BaseSelect);
    selectores[1]!.vm.$emit('update:modelValue', 'p2');
    await flushPromises();

    expect(resumir).toHaveBeenLastCalledWith('anio', 'p2');
  });

  it('filtra las tarjetas por nombre o sección', async () => {
    preparar([curso(), curso({ asignacionCursoId: 'a2', curso: 'Física', seccion: 'B' })]);

    const wrapper = await montar();
    await wrapper.get('input[type="search"]').setValue('física');

    expect(wrapper.text()).toContain('Física');
    expect(wrapper.text()).not.toContain('Biología');
  });

  it('lista años lectivos pasados cerrados y el activo, excluyendo años futuros en borrador', async () => {
    const aniosEntrada = [
      { id: 'a2027', anio: 2027, estado: 'POR_ABRIR' },
      { id: 'a2026', anio: 2026, estado: 'ACTIVO' },
      { id: 'a2025', anio: 2025, estado: 'CERRADO' },
      { id: 'a2024', anio: 2024, estado: 'CERRADO' },
    ];

    const filtrados = filtrarAniosEvaluaciones(aniosEntrada);
    expect(filtrados.map((a) => a.anio)).toEqual([2026, 2025, 2024]);
    expect(filtrados.some((a) => a.anio === 2027)).toBe(false);

    const { resumir } = preparar([curso()]);
    vi.spyOn(evaluacionesNotasService, 'listarAnios').mockResolvedValue(aniosEntrada);
    const wrapper = await montar();

    const selectorAnio = wrapper.findAllComponents(BaseSelect)[0]!;
    expect(selectorAnio.props('modelValue')).toBe('a2026');
    expect(selectorAnio.props('opciones')).toEqual([
      { valor: 'a2026', etiqueta: '2026' },
      { valor: 'a2025', etiqueta: '2025' },
      { valor: 'a2024', etiqueta: '2024' },
    ]);

    // Cambiar al año histórico 2025
    const periodos2025: PeriodoAcademicoApiDto[] = [
      {
        id: 'p2025-1',
        anioEscolarId: 'a2025',
        orden: 1,
        estado: 'CERRADO',
        fechaInicio: '2025-03-01',
        fechaFin: '2025-05-01',
      },
    ];
    vi.spyOn(periodoAcademicoService, 'listarPeriodos').mockResolvedValue(periodos2025);
    selectorAnio.vm.$emit('update:modelValue', 'a2025');
    await flushPromises();

    expect(periodoAcademicoService.listarPeriodos).toHaveBeenCalledWith('a2025');
    expect(resumir).toHaveBeenCalledWith('a2025', 'p2025-1');
  });

  describe('dentro del curso', () => {
    async function abrirCurso(cursoBase = curso()) {
      preparar([cursoBase]);
      const wrapper = await montar();
      await wrapper
        .findAll('button')
        .find((b) => /Registrar notas|Ver /.test(b.text()))!
        .trigger('click');
      await flushPromises();
      return wrapper;
    }

    it('tiene las pestañas de Contenidos/Notas, Competencias y Libreta y dice qué bimestre se ve', async () => {
      const wrapper = await abrirCurso();

      const pestanas = wrapper.findAll('.curso__pestana').map((item) => item.text());
      expect(pestanas).toEqual(['Registrar notas (1)', 'Competencias', 'Libreta']);
      expect(wrapper.get('.curso__contexto').text()).toMatch(/Estás viendo el\s*Bimestre 4 · 2026/);
    });

    it('permite cambiar a la pestaña de Competencias para ver la consolidación', async () => {
      const wrapper = await abrirCurso();

      const botonComp = wrapper
        .findAll('.curso__pestana')
        .find((item) => item.text().includes('Competencias'))!;
      await botonComp.trigger('click');
      await flushPromises();

      expect(wrapper.find('.curso__tab-competencias').exists()).toBe(true);
    });

    it('muestra la competencia en el padre y no la duplica en sus hojas', async () => {
      const wrapper = await abrirCurso();

      expect(wrapper.find('.grupo h4').text()).toBe('Unidad 1 — Genética');
      expect(wrapper.get('.grupo').text()).toContain('Indaga mediante métodos científicos');
      expect(wrapper.get('.hoja').text()).toContain('Sin competencia directa');
      expect(wrapper.get('.hoja').text()).toContain('27 de 30 calificados');
    });

    it('no muestra la barra de selección de bimestres dentro del curso para mantener el contexto del periodo', async () => {
      const wrapper = await abrirCurso();

      expect(wrapper.find('.selector-periodos').exists()).toBe(false);
      expect(wrapper.get('.curso__periodo-indicador').text()).toContain('Estás viendo el');
      expect(wrapper.get('.curso__periodo-indicador').text()).toContain('Bimestre 4 · 2026');
      expect(wrapper.get('.curso__periodo-indicador').text()).toContain('En curso (actual)');
    });

    it('en un periodo por abrir avisa y solo permite consultar notas', async () => {
      const wrapper = await abrirCurso(curso({ periodoEstado: 'POR_ABRIR' }));

      expect(wrapper.text()).toContain('Este periodo académico está por abrir.');
      expect(wrapper.get('.hoja').text()).toContain('Consultar notas');
    });

    it('un entregable cerrado no se registra aunque el periodo esté abierto', async () => {
      preparar([curso()]);
      vi.mocked(evaluacionesNotasService.listarHojas).mockResolvedValue([
        hoja({ estado: 'CERRADO' }),
      ]);
      const wrapper = await montar();
      await boton(wrapper, 'Registrar notas')!.trigger('click');
      await flushPromises();

      expect(wrapper.get('.hoja').text()).toContain('Consultar notas');
    });

    it('la pestaña Libreta consulta solo a los estudiantes de la sección del curso', async () => {
      const wrapper = await abrirCurso();

      const botonLibreta = wrapper
        .findAll('.curso__pestana')
        .find((item) => item.text().includes('Libreta'))!;
      await botonLibreta.trigger('click');
      await flushPromises();

      expect(libretaNotasService.listarEstudiantes).toHaveBeenCalledWith('anio', 'a1', undefined);
    });
  });
});
