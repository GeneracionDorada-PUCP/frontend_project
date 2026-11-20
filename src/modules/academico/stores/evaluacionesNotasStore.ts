import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { entregablesApiService } from '../services/entregablesApiService';
import { consolidacionNotasService } from '../services/consolidacionNotasService';
import { evaluacionesNotasService } from '../services/evaluacionesNotasService';
import { finalizacionCursoService } from '../services/finalizacionCursoService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type {
  AnioDocente,
  EstadoCompetenciasTarjeta,
  ResumenCursoNotas,
  ValidacionPorCurso,
} from '../types/EvaluacionesNotas';
import { notasCompletas } from '../utils/situacionCurso';

/**
 * Filtra los años lectivos visibles para el docente en Evaluaciones y notas:
 * - Se incluye el año escolar en curso (ACTIVO).
 * - Se incluyen los años escolares pasados cerrados (CERRADO con año <= año activo).
 * - Se excluyen los años futuros o en borrador (POR_ABRIR o año > año activo).
 * - Se ordenan de forma descendente por año (el activo primero, luego los históricos).
 */
export function filtrarAniosEvaluaciones(
  anios: Array<{ id: string; anio: number; estado: string }>,
): AnioDocente[] {
  const anioActivo = anios.find((a) => a.estado === 'ACTIVO');
  const limiteAnio = anioActivo?.anio ?? Infinity;

  return anios
    .filter((a) => {
      if (a.estado === 'POR_ABRIR') {
        return false;
      }
      if (anioActivo && a.anio > limiteAnio) {
        return false;
      }
      return a.estado === 'ACTIVO' || a.estado === 'CERRADO';
    })
    .sort((a, b) => b.anio - a.anio);
}

/** Periodo que se muestra al entrar: el abierto o, si no hay, el último ya iniciado. */
function periodoInicial(periodos: PeriodoAcademicoApiDto[]): PeriodoAcademicoApiDto | undefined {
  return (
    periodos.find((periodo) => periodo.estado === 'ABIERTO') ??
    periodos
      .filter((periodo) => periodo.estado === 'CERRADO')
      .sort((a, b) => b.orden - a.orden)[0] ??
    [...periodos].sort((a, b) => a.orden - b.orden)[0]
  );
}

/**
 * Estado de "Evaluaciones y notas" del docente: año, bimestre y avance de sus cursos. Los datos
 * vienen del backend; la tienda no calcula notas ni decide si un curso se puede cerrar.
 */
export const useEvaluacionesNotasStore = defineStore('evaluacionesNotas', () => {
  const anios = ref<AnioDocente[]>([]);
  const anioId = ref('');
  const periodos = ref<PeriodoAcademicoApiDto[]>([]);
  const periodoId = ref('');
  const cursos = ref<ResumenCursoNotas[]>([]);
  const validaciones = ref<ValidacionPorCurso>({});
  const estadosCompetencias = ref<Record<string, EstadoCompetenciasTarjeta>>({});
  const cargando = ref(false);
  let version = 0;

  const anioSeleccionado = computed(() => anios.value.find((anio) => anio.id === anioId.value));
  const periodoSeleccionado = computed(() =>
    periodos.value.find((periodo) => periodo.id === periodoId.value),
  );
  const periodoEnCurso = computed(() =>
    periodos.value.find((periodo) => periodo.estado === 'ABIERTO'),
  );

  async function inicializar(): Promise<void> {
    cargando.value = true;
    try {
      let listaAnios: AnioDocente[] = [];

      try {
        listaAnios = await evaluacionesNotasService.listarAnios();
      } catch {
        // En caso de error o entorno de pruebas sin mock, fallback a asignaciones
      }

      if (!listaAnios.length) {
        const asignaciones = await entregablesApiService.listarAsignaciones();
        const porId = new Map(
          asignaciones.map(({ anioEscolar }) => [
            anioEscolar.id,
            { id: anioEscolar.id, anio: anioEscolar.anio, estado: anioEscolar.estado },
          ]),
        );
        listaAnios = [...porId.values()];
      }

      anios.value = filtrarAniosEvaluaciones(listaAnios);
      const activo = anios.value.find((anio) => anio.estado === 'ACTIVO') ?? anios.value[0];
      if (activo) {
        await seleccionarAnio(activo.id);
      } else {
        cursos.value = [];
      }
    } finally {
      cargando.value = false;
    }
  }

  async function seleccionarAnio(id: string): Promise<void> {
    anioId.value = id;
    periodos.value = await periodoAcademicoService.listarPeriodos(id);
    await seleccionarPeriodo(periodoInicial(periodos.value)?.id ?? '');
  }

  async function seleccionarPeriodo(id: string): Promise<void> {
    periodoId.value = id;
    await cargarCursos();
  }

  /** Vuelve a consultar el avance y la validación de A4 de los cursos completos. */
  async function cargarCursos(_forzar = false): Promise<void> {
    const actual = ++version;
    if (!anioId.value || !periodoId.value) {
      cursos.value = [];
      validaciones.value = {};
      estadosCompetencias.value = {};
      return;
    }
    cargando.value = true;
    try {
      const resumenes = await evaluacionesNotasService.resumirCursos(anioId.value, periodoId.value);
      if (actual !== version) {
        return;
      }
      // Se esperan las validaciones antes de publicar los cursos para evitar que la tarjeta
      // aparezca primero como "Faltan requisitos" y cambie sola a "Listo para cerrar".
      const nuevasValidaciones = await validarCompletos(resumenes);
      const nuevosEstadosCompetencias = await cargarEstadosCompetencias(resumenes);
      if (actual !== version) {
        return;
      }
      cursos.value = resumenes;
      validaciones.value = nuevasValidaciones;
      estadosCompetencias.value = nuevosEstadosCompetencias;
    } finally {
      if (actual === version) {
        cargando.value = false;
      }
    }
  }

  async function cargarEstadosCompetencias(
    resumenes: ResumenCursoNotas[],
  ): Promise<Record<string, EstadoCompetenciasTarjeta>> {
    const finalizados = resumenes.filter(
      (curso) => curso.estadoFinalizacion === 'FINALIZADO' && curso.periodoEstado === 'ABIERTO',
    );
    const entradas = await Promise.all(
      finalizados.map(async (curso) => {
        try {
          const vistaPrevia = await consolidacionNotasService.previsualizar({
            asignacionCursoId: curso.asignacionCursoId,
            periodoAcademicoId: curso.periodoAcademicoId,
          });
          // Un resultado NO_TRABAJADA solo deja constancia de que la competencia no se
          // trabajó en este bimestre; no requiere una fase colegiada ni un botón adicional.
          const sinCompetenciasEvaluables =
            vistaPrevia.resultados.length === 0 ||
            vistaPrevia.resultados.every((resultado) => resultado.estado === 'NO_TRABAJADA');
          const pendientesContenido = (vistaPrevia.cursosArea ?? [])
            .filter((item) => item.estadoContenido !== 'FINALIZADO')
            .map((item) => ({ nombre: item.nombre, docente: item.docente ?? null }));
          let consolidacionFinalizada = false;
          if (vistaPrevia.contenidoAreaCompleto && !sinCompetenciasEvaluables) {
            const persistida = await consolidacionNotasService.consultar({
              asignacionCursoId: curso.asignacionCursoId,
              periodoAcademicoId: curso.periodoAcademicoId,
            });
            consolidacionFinalizada = persistida.consolidacionConfirmada === true && persistida.completo;
          }
          return [
            curso.asignacionCursoId,
            {
              contenidoAreaCompleto: vistaPrevia.contenidoAreaCompleto ?? false,
              pendientesContenido,
              consolidacionFinalizada,
              sinCompetenciasEvaluables,
            },
          ] as const;
        } catch {
          return [
            curso.asignacionCursoId,
            {
              contenidoAreaCompleto: false,
              pendientesContenido: [],
              consolidacionFinalizada: false,
              sinCompetenciasEvaluables: false,
            },
          ] as const;
        }
      }),
    );
    return Object.fromEntries(entradas);
  }

  async function validarCompletos(resumenes: ResumenCursoNotas[]): Promise<ValidacionPorCurso> {
    const candidatos = resumenes.filter(
      (curso) =>
        curso.estadoFinalizacion === 'EN_PROCESO' &&
        curso.periodoEstado === 'ABIERTO' &&
        notasCompletas(curso),
    );
    const respuestas = await Promise.all(
      candidatos.map(async (curso) => {
        // Si la validación no responde, el curso sigue sin poder cerrarse desde la tarjeta.
        const verificacion = await finalizacionCursoService
          .verificar(curso.asignacionCursoId, curso.periodoAcademicoId)
          .catch(() => null);
        return [curso.asignacionCursoId, verificacion?.validacion ?? undefined] as const;
      }),
    );
    return Object.fromEntries(respuestas);
  }

  return {
    anios,
    anioId,
    periodos,
    periodoId,
    cursos,
    validaciones,
    estadosCompetencias,
    cargando,
    anioSeleccionado,
    periodoSeleccionado,
    periodoEnCurso,
    inicializar,
    seleccionarAnio,
    seleccionarPeriodo,
    cargarCursos,
  };
});
