import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { entregablesApiService } from '../services/entregablesApiService';
import { evaluacionesNotasService } from '../services/evaluacionesNotasService';
import { finalizacionCursoService } from '../services/finalizacionCursoService';
import { periodoAcademicoService } from '../services/periodoAcademicoService';
import type { PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type {
  AnioDocente,
  ResumenCursoNotas,
  ValidacionPorCurso,
} from '../types/EvaluacionesNotas';
import { notasCompletas } from '../utils/situacionCurso';

/** Periodo que se muestra al entrar: el abierto o, si no hay, el último ya iniciado. */
function periodoInicial(periodos: PeriodoAcademicoApiDto[]): PeriodoAcademicoApiDto | undefined {
  return (
    periodos.find((periodo) => periodo.estado === 'ABIERTO') ??
    [...periodos].reverse().find((periodo) => periodo.estado === 'CERRADO') ??
    periodos[0]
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
      const asignaciones = await entregablesApiService.listarAsignaciones();
      const porId = new Map(
        asignaciones.map(({ anioEscolar }) => [
          anioEscolar.id,
          { id: anioEscolar.id, anio: anioEscolar.anio, estado: anioEscolar.estado },
        ]),
      );
      anios.value = [...porId.values()].sort((a, b) => b.anio - a.anio);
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
  async function cargarCursos(): Promise<void> {
    const actual = ++version;
    if (!anioId.value || !periodoId.value) {
      cursos.value = [];
      return;
    }
    cargando.value = true;
    try {
      const resumenes = await evaluacionesNotasService.resumirCursos(anioId.value, periodoId.value);
      if (actual !== version) {
        return;
      }
      cursos.value = resumenes;
      validaciones.value = {};
      await validarCompletos(resumenes, actual);
    } finally {
      if (actual === version) {
        cargando.value = false;
      }
    }
  }

  async function validarCompletos(resumenes: ResumenCursoNotas[], actual: number): Promise<void> {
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
    if (actual === version) {
      validaciones.value = Object.fromEntries(respuestas);
    }
  }

  return {
    anios,
    anioId,
    periodos,
    periodoId,
    cursos,
    validaciones,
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
