<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  ArrowLeftRight,
  BadgeCheck,
  Download,
  Info,
  ListOrdered,
  Lock,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useToast } from '@/shared/composables/useToast';
import type {
  AsistenciaPeriodoLibreta,
  CompetenciaLibreta,
  CursoLibreta,
  HojaLibreta,
  LibretaNotas,
  SeccionDetalleLibreta,
  UnidadLibreta,
} from '../../types/LibretaNotas';
import {
  etiquetaPeriodo,
  etiquetaPeriodoRomano,
  nombreModalidad,
} from '../../utils/periodosEtiquetas';
import SelectorPeriodos from '../evaluaciones/SelectorPeriodos.vue';
import LibretaCelda from './LibretaCelda.vue';
import LibretaDetalleModal from './LibretaDetalleModal.vue';
import LibretaDocumento from './LibretaDocumento.vue';
import LibretaUnidadAcordion from './LibretaUnidadAcordion.vue';

interface Props {
  libreta: LibretaNotas;
  /** Oculta "Cambiar estudiante" cuando el usuario solo tiene un estudiante. */
  puedeCambiar?: boolean;
  /** Limita la consulta a un curso específico cuando se accede desde la vista de curso. */
  asignacionCursoId?: string;
  /** Periodo académico fijo cuando se accede desde la vista de curso en un periodo específico. */
  periodoAcademicoId?: string;
}

const ESCALA = [
  {
    nivel: 'AD',
    nombre: 'Logro destacado',
    detalle: 'Supera el nivel esperado de la competencia.',
  },
  { nivel: 'A', nombre: 'Logro esperado', detalle: 'Alcanza el estándar previsto para el grado.' },
  { nivel: 'B', nombre: 'En proceso', detalle: 'Está próximo al logro y requiere acompañamiento.' },
  {
    nivel: 'C',
    nombre: 'En inicio',
    detalle: 'Muestra dificultades recurrentes en los desempeños.',
  },
];

const props = withDefaults(defineProps<Props>(), {
  puedeCambiar: true,
  asignacionCursoId: undefined,
  periodoAcademicoId: undefined,
});
const emit = defineEmits<{ cambiar: [] }>();
const toast = useToast();

const vista = ref<'contenidos' | 'competencias'>('contenidos');
const modalAbierto = ref(false);
const modalTitulo = ref('');
const modalDescripcion = ref('');
const modalAsignacion = ref<CursoLibreta | null>(null);
const modalCompetencia = ref<CompetenciaLibreta | null>(null);
const documento = ref<HTMLElement | null>(null);
const descargando = ref(false);

const totalPeriodos = computed(() => props.libreta.periodos.length);
const periodoDetalle = ref(
  props.periodoAcademicoId ??
    (
      props.libreta.periodos.find((periodo) => periodo.estado === 'ABIERTO') ??
      props.libreta.periodos[0]
    )?.id ??
    '',
);

const modoCurso = computed(() => Boolean(props.asignacionCursoId));

const cursoActual = computed<CursoLibreta | null>(() => {
  if (props.asignacionCursoId) {
    const cursoEncontrado = props.libreta.cursos.find(
      (c) => c.asignacionCursoId === props.asignacionCursoId,
    );
    if (cursoEncontrado) {
      return cursoEncontrado;
    }
  }
  return props.libreta.cursos[0] ?? null;
});

const bimestreActual = computed(() => {
  if (!cursoActual.value) {
    return null;
  }
  const idBuscado = props.periodoAcademicoId ?? periodoDetalle.value;
  return (
    cursoActual.value.bimestres.find((b) => b.periodoAcademicoId === idBuscado) ??
    cursoActual.value.bimestres[0] ??
    null
  );
});

const nombrePeriodoActual = computed(() => {
  if (!bimestreActual.value) {
    return '';
  }
  return etiquetaPeriodo(bimestreActual.value.orden, totalPeriodos.value);
});

const unidadesBimestre = computed<UnidadLibreta[]>(() => {
  return bimestreActual.value?.unidades ?? [];
});

function obtenerTodasLasHojas(unidad: UnidadLibreta): HojaLibreta[] {
  return [
    ...unidad.hojas,
    ...(unidad.subunidades ?? []).flatMap((sub) => obtenerTodasLasHojas(sub)),
  ];
}

const tieneHojasBimestre = computed(() => {
  return unidadesBimestre.value.some(
    (u) => u.hojas.length > 0 || (u.subunidades && u.subunidades.length > 0),
  );
});

watch(
  () => props.periodoAcademicoId,
  (nuevoPeriodo) => {
    if (nuevoPeriodo) {
      periodoDetalle.value = nuevoPeriodo;
    }
  },
);

const nombrePeriodoDetalle = computed(() => {
  const orden = props.libreta.periodos.find((item) => item.id === periodoDetalle.value)?.orden ?? 1;
  return etiquetaPeriodo(orden, totalPeriodos.value);
});
const iniciales = computed(() => {
  const [apellidos = '', nombres = ''] = props.libreta.estudiante.nombre.split(',');
  return `${nombres.trim().charAt(0)}${apellidos.trim().charAt(0)}`.toUpperCase();
});
const etiquetaContenidos = computed(() =>
  props.libreta.tipoRegistro === 'CUALITATIVO'
    ? 'Libreta de contenidos (niveles de logro)'
    : 'Libreta de contenidos (notas 0 a 20)',
);

const competenciasVisibles = computed<CompetenciaLibreta[]>(() => {
  if (!modoCurso.value || !cursoActual.value) {
    return props.libreta.competencias;
  }
  return props.libreta.competencias.filter((c) => c.cursos.includes(cursoActual.value!.curso));
});

const periodosVisibles = computed(() => {
  if (modoCurso.value && props.periodoAcademicoId) {
    const periodoActual = props.libreta.periodos.find((p) => p.id === props.periodoAcademicoId);
    return periodoActual ? [periodoActual] : props.libreta.periodos;
  }
  return props.libreta.periodos;
});

function celdasPeriodosVisibles(competencia: CompetenciaLibreta) {
  const ids = new Set(periodosVisibles.value.map((p) => p.id));
  return competencia.bimestres.filter((celda) => ids.has(celda.periodoAcademicoId));
}

const competenciasCompletas = computed(
  () => competenciasVisibles.value.filter((competencia) => competencia.completo).length,
);

const modoBimestreFijo = ref(false);

function abrirDetalleBimestreCurso(
  curso: CursoLibreta,
  bimestre: { periodoAcademicoId: string; orden: number },
): void {
  modoBimestreFijo.value = true;
  modalCompetencia.value = null;
  modalAsignacion.value = curso;
  periodoDetalle.value = bimestre.periodoAcademicoId;
  modalTitulo.value = `${curso.curso} — ${etiquetaPeriodoRomano(bimestre.orden, totalPeriodos.value)}`;
  modalDescripcion.value = `Unidades y entregables que aportan a la calificación del curso en el ${etiquetaPeriodo(bimestre.orden, totalPeriodos.value)}.`;
  modalAbierto.value = true;
}

function abrirDetalleBimestreCompetencia(
  competencia: CompetenciaLibreta,
  celda: { periodoAcademicoId: string; orden: number },
): void {
  modoBimestreFijo.value = true;
  modalAsignacion.value = null;
  modalCompetencia.value = competencia;
  periodoDetalle.value = celda.periodoAcademicoId;
  modalTitulo.value = `${competencia.competencia} — ${etiquetaPeriodoRomano(celda.orden, totalPeriodos.value)}`;
  modalDescripcion.value = `Evidencias y entregables evaluados para esta competencia en el ${etiquetaPeriodo(celda.orden, totalPeriodos.value)}.`;
  modalAbierto.value = true;
}

const unidadesModal = computed<UnidadLibreta[]>(() => {
  if (modalAsignacion.value) {
    const bimestre = modalAsignacion.value.bimestres.find(
      (item) => item.periodoAcademicoId === periodoDetalle.value,
    );
    return bimestre?.unidades ?? [];
  }
  return [];
});

const seccionesModal = computed<SeccionDetalleLibreta[]>(() => {
  const competencia = modalCompetencia.value;
  if (!competencia) {
    return [];
  }
  const cursosParaHojas =
    modoCurso.value && cursoActual.value ? [cursoActual.value] : props.libreta.cursos;
  const secciones: SeccionDetalleLibreta[] = [];

  for (const curso of cursosParaHojas) {
    const bimestre = curso.bimestres.find(
      (item) => item.periodoAcademicoId === periodoDetalle.value,
    );
    if (!bimestre) {
      continue;
    }

    const hojas = bimestre.unidades
      .flatMap(obtenerTodasLasHojas)
      .filter((hoja) => hoja.competencia?.id === competencia.competenciaId);

    if (hojas.length > 0) {
      secciones.push({
        id: `${curso.asignacionCursoId}-${competencia.competenciaId}`,
        titulo: curso.curso,
        subtitulo: `Docente: ${curso.docente}`,
        resultado: null,
        hojas,
      });
    }
  }

  return secciones;
});

function resolverAreaCompetencia(comp: CompetenciaLibreta): string {
  if (comp.areaCurricular && comp.areaCurricular.trim()) {
    return comp.areaCurricular.trim();
  }
  for (const cursoNombre of comp.cursos) {
    const cursoObj = props.libreta.cursos.find((c) => c.curso === cursoNombre);
    if (cursoObj?.areaCurricular && cursoObj.areaCurricular.trim()) {
      return cursoObj.areaCurricular.trim();
    }
  }
  return 'Otras Áreas Curriculares';
}

const gruposPorArea = computed(() => {
  const mapa = new Map<string, CompetenciaLibreta[]>();
  for (const comp of competenciasVisibles.value) {
    const area = resolverAreaCompetencia(comp);
    const lista = mapa.get(area) ?? [];
    lista.push(comp);
    mapa.set(area, lista);
  }
  return [...mapa.entries()].map(([area, competencias]) => ({
    area,
    competencias,
  }));
});

function calificacionFinalCompetencia(competencia: CompetenciaLibreta): string {
  if (competencia.calificacionFinal) {
    return competencia.calificacionFinal;
  }
  // Si todos los periodos están evaluados o completos, calcular moda
  const bimestresValidos = competencia.bimestres.filter(
    (b) =>
      (b.estado === 'CALIFICADO' || b.estado === 'EXONERADO') &&
      (b.nivelLogro || b.resultado),
  );
  if (
    bimestresValidos.length === competencia.bimestres.length &&
    competencia.bimestres.length > 0
  ) {
    const niveles = bimestresValidos.map((b) => b.nivelLogro ?? b.resultado!);
    const frecuencias = new Map<string, number>();
    for (const n of niveles) {
      frecuencias.set(n, (frecuencias.get(n) ?? 0) + 1);
    }
    let mejorNivel = niveles[niveles.length - 1];
    let maxFrec = 0;
    for (const [nivel, frec] of frecuencias.entries()) {
      if (frec > maxFrec) {
        maxFrec = frec;
        mejorNivel = nivel;
      }
    }
    return mejorNivel;
  }
  return '';
}

const cursoSeleccionadoCurva = ref(
  props.asignacionCursoId ?? props.libreta.cursos[0]?.asignacionCursoId ?? '',
);
const cursoParaCurva = computed(() => {
  if (modoCurso.value && cursoActual.value) {
    return cursoActual.value;
  }
  return (
    props.libreta.cursos.find((c) => c.asignacionCursoId === cursoSeleccionadoCurva.value) ??
    props.libreta.cursos[0] ??
    null
  );
});

interface PuntoCurva {
  x: number;
  y: number;
  nota: string | number;
  bimestre: string;
}

const lineasGuiaY = [
  { valor: 20, y: 30 },
  { valor: 15, y: 70 },
  { valor: 10, y: 110 },
  { valor: 5, y: 150 },
  { valor: 0, y: 190 },
];

const marcadoresEjeX = computed(() => {
  const xs = [90, 203, 316, 430];
  return props.libreta.periodos.slice(0, 4).map((periodo, idx) => ({
    nombre: etiquetaPeriodo(periodo.orden, totalPeriodos.value),
    x: xs[idx] ?? 90 + idx * 113,
  }));
});

const puntosCurvaSvg = computed<PuntoCurva[]>(() => {
  if (!cursoParaCurva.value) {
    return [];
  }
  const xs = [90, 203, 316, 430];
  const minY = 30; // 20
  const maxY = 190; // 0
  const puntos: PuntoCurva[] = [];

  cursoParaCurva.value.bimestres.forEach((bim, idx) => {
    if (bim.estado !== 'CALIFICADO' || bim.resultado === null) {
      return;
    }
    const num = Number(bim.resultado);
    if (isNaN(num)) {
      return;
    }
    const clamped = Math.max(0, Math.min(20, num));
    const factor = clamped / 20;
    const y = maxY - factor * (maxY - minY);
    const x = xs[idx] ?? 90 + idx * 113;
    puntos.push({
      x,
      y,
      nota: bim.resultado,
      bimestre: etiquetaPeriodo(bim.orden, totalPeriodos.value),
    });
  });

  return puntos;
});

const polilineaCurvaPuntos = computed(() =>
  puntosCurvaSvg.value.map((p) => `${p.x},${p.y}`).join(' '),
);

const todosBimestresEvaluados = computed(() => {
  if (!cursoParaCurva.value) {
    return false;
  }
  return (
    cursoParaCurva.value.bimestres.length === 4 &&
    cursoParaCurva.value.bimestres.every((b) => b.estado === 'CALIFICADO' && b.resultado !== null)
  );
});

const esExoneradoCurso = computed(() => {
  if (!cursoParaCurva.value) {
    return false;
  }
  return cursoParaCurva.value.bimestres.some((b) => b.estado === 'EXONERADO');
});

const condicionTexto = computed(() => {
  if (esExoneradoCurso.value) {
    return 'EXONERADO';
  }
  if (!todosBimestresEvaluados.value) {
    return 'Evaluación en curso';
  }
  const numFinal = Number(cursoParaCurva.value?.calificacionFinal);
  if (!isNaN(numFinal)) {
    return numFinal >= 11 ? 'Aprobado' : 'Desaprobado';
  }
  return 'Concluido';
});

const condicionClase = computed(() => {
  if (esExoneradoCurso.value) {
    return 'libreta-condicion--exonerado';
  }
  if (!todosBimestresEvaluados.value) {
    return 'libreta-condicion--en-curso';
  }
  const numFinal = Number(cursoParaCurva.value?.calificacionFinal);
  if (!isNaN(numFinal)) {
    return numFinal >= 11 ? 'libreta-condicion--aprobado' : 'libreta-condicion--desaprobado';
  }
  return 'libreta-condicion--en-curso';
});

// La descarga de la libreta está deshabilitada en la vista; la función se conserva hasta reactivarla.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function handleDescargar(): Promise<void> {
  if (!documento.value || descargando.value) {
    return;
  }
  descargando.value = true;
  try {
    const { default: html2pdf } = await import('html2pdf.js');
    await html2pdf()
      .set({
        margin: 8,
        filename: `libreta-${props.libreta.estudiante.codigo}-${props.libreta.anio}.pdf`,
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      })
      .from(documento.value)
      .save();
  } catch {
    toast.error('No se pudo generar el PDF de la libreta. Intente nuevamente.');
  } finally {
    descargando.value = false;
  }
}

function obtenerAsistenciaPeriodo(periodoId: string): AsistenciaPeriodoLibreta | undefined {
  return props.libreta.asistencia?.find((a) => a.periodoAcademicoId === periodoId);
}

function obtenerComportamientoPeriodo(periodoId: string): string | null {
  const comp = props.libreta.comportamiento?.find((c) => c.periodoAcademicoId === periodoId);
  return comp?.nota ?? null;
}

const observacionComportamiento = computed(() => {
  const comp = props.libreta.comportamiento?.find((c) => c.observacion && c.observacion.trim());
  return comp?.observacion ?? '';
});

const comportamientoFinal = computed(() => {
  if (!props.libreta.comportamiento?.length) {
    return null;
  }
  const notas = props.libreta.comportamiento
    .map((c) => c.nota)
    .filter((n): n is string => n !== null);
  if (notas.length === props.libreta.periodos.length && notas.length > 0) {
    return notas[notas.length - 1];
  }
  return null;
});

function obtenerApreciacionPeriodo(periodoId: string): string | null {
  const ap = props.libreta.apreciaciones?.find((a) => a.periodoAcademicoId === periodoId);
  return ap?.texto ?? null;
}
</script>

<template>
  <div class="libreta">
    <header class="libreta__estudiante">
      <span class="libreta__avatar" aria-hidden="true">{{ iniciales }}</span>
      <div class="libreta__datos">
        <h3>{{ libreta.estudiante.nombre }}</h3>
        <p>
          <span
            >Código: <strong>{{ libreta.estudiante.codigo }}</strong></span
          >
          <span v-if="libreta.estudiante.dni"
            >DNI: <strong>{{ libreta.estudiante.dni }}</strong></span
          >
          <span>{{ libreta.grado }} · {{ libreta.seccion }} · {{ libreta.anio }}</span>
        </p>
      </div>
      <div class="libreta__acciones">
        <BaseBoton
          v-if="puedeCambiar"
          variante="secundario"
          :icono="ArrowLeftRight"
          @click="emit('cambiar')"
        >
          Cambiar estudiante
        </BaseBoton>
        <BaseBoton :icono="Download" :deshabilitado="true"> Descargar libreta </BaseBoton>
      </div>
    </header>

    <BaseAlerta v-for="observacion in libreta.observaciones" :key="observacion" tipo="advertencia">
      {{ observacion }}
    </BaseAlerta>

    <nav class="libreta__vistas" role="tablist" aria-label="Tipo de libreta">
      <button
        type="button"
        role="tab"
        :aria-selected="vista === 'contenidos'"
        :class="['libreta__vista', { 'libreta__vista--activa': vista === 'contenidos' }]"
        @click="vista = 'contenidos'"
      >
        <ListOrdered :size="16" aria-hidden="true" /> {{ etiquetaContenidos }}
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="vista === 'competencias'"
        :class="['libreta__vista', { 'libreta__vista--activa': vista === 'competencias' }]"
        @click="vista = 'competencias'"
      >
        <BadgeCheck :size="16" aria-hidden="true" /> Libreta de competencias (AD · A · B · C)
      </button>
    </nav>

    <section v-if="vista === 'contenidos'" class="libreta__panel" aria-label="Libreta por curso">
      <!-- MODO CURSO: Solo este curso y bimestre, con desglose de padres e hijos inline -->
      <template v-if="modoCurso && cursoActual">
        <div class="libreta-curso-card">
          <div class="libreta-curso-card__cabecera">
            <div>
              <span class="libreta-curso-card__etiqueta">{{
                cursoActual.areaCurricular || 'Área curricular'
              }}</span>
              <h3 class="libreta-curso-card__titulo">{{ cursoActual.curso }}</h3>
              <p class="libreta-curso-card__docente">Docente: {{ cursoActual.docente }}</p>
            </div>
            <div class="libreta-curso-card__periodo-badge">
              <span class="libreta-curso-card__periodo-nombre">{{ nombrePeriodoActual }}</span>
              <div class="libreta-curso-card__nota-bimestre">
                <span class="libreta-curso-card__nota-lbl">Calificación del periodo:</span>
                <LibretaCelda
                  v-if="bimestreActual"
                  :estado="bimestreActual.estado"
                  :resultado="bimestreActual.resultado"
                />
              </div>
            </div>
          </div>

          <div class="libreta-desglose">
            <div class="libreta-desglose__cabecera">
              <h4>Unidades y entregables del periodo</h4>
              <p>
                Desglose de entregables que aportan a la calificación del curso en
                {{ nombrePeriodoActual.toLowerCase() }}.
              </p>
            </div>

            <div
              v-if="!unidadesBimestre.length || !tieneHojasBimestre"
              class="libreta-desglose__vacio"
            >
              Este curso aún no tiene entregables publicados en este bimestre.
            </div>

            <div v-else class="libreta-unidades-lista">
              <LibretaUnidadAcordion
                v-for="unidad in unidadesBimestre"
                :key="unidad.id ?? 'sin-unidad'"
                :unidad="unidad"
              />
            </div>
          </div>
        </div>
      </template>

      <!-- MODO GENERAL (Director / Apoderado): Tabla con todos los cursos y bimestres -->
      <template v-else>
        <header class="libreta__panel-cabecera">
          <h4>Resultados por curso y {{ nombreModalidad(totalPeriodos).toLowerCase() }}</h4>
          <p>
            Cada resultado se calcula con los entregables del periodo según sus pesos. Si falta una
            nota, el curso no muestra resultado.
          </p>
        </header>
        <div class="libreta__tabla">
          <table>
            <thead>
              <tr>
                <th class="izquierda">Curso</th>
                <th class="izquierda">Docente</th>
                <th v-for="periodo in libreta.periodos" :key="periodo.id">
                  {{ etiquetaPeriodoRomano(periodo.orden, totalPeriodos) }}
                </th>
                <th class="columna-final">Final</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="curso in libreta.cursos" :key="curso.asignacionCursoId">
                <tr>
                  <td class="izquierda">
                    <strong class="libreta__curso-simple">{{ curso.curso }}</strong>
                  </td>
                  <td class="izquierda libreta__docente">{{ curso.docente }}</td>
                  <td
                    v-for="bimestre in curso.bimestres"
                    :key="bimestre.periodoAcademicoId"
                    class="libreta__td-celda"
                  >
                    <button
                      v-if="curso.detalleDisponible && (bimestre.estado === 'CALIFICADO' || bimestre.unidades.length > 0)"
                      type="button"
                      class="libreta__celda-btn"
                      :aria-label="`Ver detalle de ${curso.curso} en ${etiquetaPeriodoRomano(bimestre.orden, totalPeriodos)}`"
                      :title="`Ver detalle de ${curso.curso} en ${etiquetaPeriodoRomano(bimestre.orden, totalPeriodos)}`"
                      @click="abrirDetalleBimestreCurso(curso, bimestre)"
                    >
                      <LibretaCelda :estado="bimestre.estado" :resultado="bimestre.resultado" />
                    </button>
                    <span
                      v-else-if="!curso.detalleDisponible"
                      class="libreta__celda-bloqueada"
                      title="Sin acceso"
                    >
                      <Lock :size="12" aria-hidden="true" />
                      <LibretaCelda :estado="bimestre.estado" :resultado="bimestre.resultado" />
                    </span>
                    <div v-else class="libreta__celda-estatica">
                      <LibretaCelda :estado="bimestre.estado" :resultado="bimestre.resultado" />
                    </div>
                  </td>
                  <td class="columna-final">
                    <strong>{{ curso.calificacionFinal }}</strong>
                  </td>
                </tr>
              </template>
              <tr v-if="!libreta.cursos.length">
                <td :colspan="libreta.periodos.length + 3">
                  El estudiante no tiene cursos asignados en este año.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <!-- Gráfico de Curva Bimestral (0 a 20) y Condición Académica -->
      <div v-if="cursoParaCurva" class="libreta-inferior-grid">
        <!-- Curva Bimestral -->
        <section class="libreta-curva-card" aria-label="Curva bimestral del curso">
          <header class="libreta-curva-card__header">
            <div>
              <h4>Curva Bimestral por Asignatura — {{ cursoParaCurva.curso }}</h4>
              <p>Evolución del rendimiento durante los periodos evaluativos</p>
            </div>
            <div v-if="!modoCurso && libreta.cursos.length > 1" class="libreta-curva-selector">
              <select v-model="cursoSeleccionadoCurva" aria-label="Seleccionar curso para la curva">
                <option
                  v-for="c in libreta.cursos"
                  :key="c.asignacionCursoId"
                  :value="c.asignacionCursoId"
                >
                  {{ c.curso }}
                </option>
              </select>
            </div>
          </header>

          <div class="libreta-curva-grafico-wrap">
            <svg
              class="libreta-curva-svg"
              viewBox="0 0 520 230"
              preserveAspectRatio="xMidYMid meet"
              aria-hidden="true"
            >
              <!-- Líneas guía horizontales con escala 0, 5, 10, 15, 20 -->
              <g class="libreta-curva-grid">
                <g v-for="linea in lineasGuiaY" :key="linea.valor">
                  <text x="35" :y="linea.y + 4" text-anchor="end" class="libreta-curva-label-y">
                    {{ linea.valor }}
                  </text>
                  <line
                    x1="45"
                    :y1="linea.y"
                    x2="495"
                    :y2="linea.y"
                    :stroke="linea.valor === 11 ? '#cbd5e1' : '#f1f5f9'"
                    :stroke-width="linea.valor === 11 ? '1.5' : '1'"
                    :stroke-dasharray="linea.valor === 11 ? '4 3' : 'none'"
                  />
                </g>
              </g>

              <!-- Eje X: Etiquetas de bimestres -->
              <g class="libreta-curva-eje-x">
                <text
                  v-for="(eje, eIdx) in marcadoresEjeX"
                  :key="eIdx"
                  :x="eje.x"
                  y="215"
                  text-anchor="middle"
                  class="libreta-curva-label-x"
                >
                  {{ eje.nombre }}
                </text>
              </g>

              <!-- Polilínea que conecta las notas evaluadas -->
              <polyline
                v-if="puntosCurvaSvg.length > 1"
                :points="polilineaCurvaPuntos"
                fill="none"
                stroke="#2563eb"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
              />

              <!-- Puntos de cada nota evaluada -->
              <g v-for="(p, pIdx) in puntosCurvaSvg" :key="pIdx" class="libreta-curva-punto-grupo">
                <circle
                  :cx="p.x"
                  :cy="p.y"
                  r="5.5"
                  fill="#2563eb"
                  stroke="#ffffff"
                  stroke-width="2.5"
                />
                <rect :x="p.x - 14" :y="p.y - 25" width="28" height="18" rx="4" fill="#1e293b" />
                <text
                  :x="p.x"
                  :y="p.y - 13"
                  text-anchor="middle"
                  fill="#ffffff"
                  font-size="10"
                  font-weight="700"
                >
                  {{ p.nota }}
                </text>
              </g>

              <!-- Mensaje si no hay notas aún -->
              <text
                v-if="puntosCurvaSvg.length === 0"
                x="260"
                y="115"
                text-anchor="middle"
                fill="#94a3b8"
                font-size="13"
              >
                Aún no hay calificaciones registradas para este curso
              </text>
            </svg>
          </div>
        </section>

        <!-- Tarjeta de Condición Académica -->
        <section class="libreta-condicion-card" aria-label="Condición académica">
          <h4>Condición Académica</h4>
          <p class="libreta-condicion-card__desc">Situación del estudiante en el curso</p>
          <div class="libreta-condicion-card__badge-wrap">
            <span :class="['libreta-condicion-badge', condicionClase]">
              {{ condicionTexto }}
            </span>
          </div>
          <div class="libreta-condicion-card__detalles">
            <div class="libreta-condicion-item">
              <span>Curso:</span>
              <strong>{{ cursoParaCurva.curso }}</strong>
            </div>
            <div class="libreta-condicion-item">
              <span>Docente:</span>
              <strong>{{ cursoParaCurva.docente }}</strong>
            </div>
            <div class="libreta-condicion-item">
              <span>Promedio Final:</span>
              <strong>{{ cursoParaCurva.calificacionFinal || '—' }}</strong>
            </div>
          </div>
        </section>
      </div>

      <p v-if="!modoCurso" class="libreta__nota">
        <Info :size="15" aria-hidden="true" />
        La columna Final es un promedio referencial que aparece solo cuando todos los periodos
        tienen resultado. No es una nota anual oficial ni una decisión de promoción.
      </p>
      <p v-else class="libreta__nota">
        <Info :size="15" aria-hidden="true" />
        La calificación del periodo se calcula a partir de las hojas terminales vigentes y sus pesos
        relativos.
      </p>
    </section>

    <section v-else class="libreta__panel" aria-label="Libreta por competencia">
      <div class="libreta__resumen-competencias">
        <div class="libreta__desempeno">
          <span>Competencias completas</span>
          <strong>{{ competenciasCompletas }} de {{ competenciasVisibles.length }}</strong>
        </div>
        <ul class="libreta__escala">
          <li v-for="item in ESCALA" :key="item.nivel">
            <span class="libreta__nivel">{{ item.nivel }}</span>
            <div>
              <strong>{{ item.nombre }}</strong>
              <small>{{ item.detalle }}</small>
            </div>
          </li>
        </ul>
      </div>
      <!-- Tabla Consolidada por Área Curricular y Competencia (Formato Oficial MINEDU / CNEB) -->
      <div class="libreta__tabla libreta__tabla--competencias-oficial">
        <table>
          <thead>
            <tr>
              <th class="izquierda libreta__th-area">Área</th>
              <th class="izquierda libreta__th-competencia">Criterios de evaluación</th>
              <th v-for="periodo in periodosVisibles" :key="periodo.id">
                {{ etiquetaPeriodoRomano(periodo.orden, totalPeriodos) }}
              </th>
              <th class="columna-final">Final</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="grupo in gruposPorArea" :key="grupo.area">
              <tr
                v-for="(competencia, idx) in grupo.competencias"
                :key="competencia.competenciaId"
                class="libreta__fila-competencia"
              >
                <!-- Columna Área con Rowspan vertical -->
                <td
                  v-if="idx === 0"
                  :rowspan="grupo.competencias.length"
                  class="libreta__col-area"
                >
                  <strong class="libreta__area-nombre">{{ grupo.area }}</strong>
                </td>

                <!-- Columna Criterios de evaluación (Competencia) -->
                <td class="izquierda libreta__col-competencia">
                  <strong class="libreta__competencia-nombre">{{ competencia.competencia }}</strong>
                  <small v-if="!modoCurso" class="libreta__competencia-docente">
                    {{ competencia.cursos.join(', ') }}
                    <template v-if="competencia.docentes.length">· {{ competencia.docentes.join(', ') }}</template>
                  </small>
                </td>

                <!-- Columnas de Bimestres evaluativos -->
                <td
                  v-for="celda in celdasPeriodosVisibles(competencia)"
                  :key="celda.periodoAcademicoId"
                  class="libreta__td-celda"
                >
                  <button
                    v-if="celda.estado === 'CALIFICADO' || celda.estado === 'PENDIENTE'"
                    type="button"
                    class="libreta__celda-btn libreta__celda-btn--competencia"
                    :aria-label="`Ver detalle de ${competencia.competencia} en ${etiquetaPeriodoRomano(celda.orden, totalPeriodos)}`"
                    :title="`Ver detalle de ${competencia.competencia} en ${etiquetaPeriodoRomano(celda.orden, totalPeriodos)}`"
                    @click="abrirDetalleBimestreCompetencia(competencia, celda)"
                  >
                    <span
                      v-if="celda.estado === 'CALIFICADO'"
                      class="libreta__nivel"
                      :class="`libreta__nivel--${(celda.nivelLogro ?? celda.resultado ?? '').toLowerCase()}`"
                      :title="celda.resultado ?? undefined"
                    >
                      {{ celda.nivelLogro ?? celda.resultado }}
                    </span>
                    <LibretaCelda v-else :estado="celda.estado" />
                  </button>
                  <div v-else class="libreta__celda-estatica">
                    <LibretaCelda :estado="celda.estado" />
                  </div>
                </td>

                <!-- Columna Calificación Final de la Competencia -->
                <td class="columna-final libreta__td-final">
                  <span
                    v-if="calificacionFinalCompetencia(competencia)"
                    class="libreta__nivel"
                    :class="`libreta__nivel--${calificacionFinalCompetencia(competencia).toLowerCase()}`"
                  >
                    {{ calificacionFinalCompetencia(competencia) }}
                  </span>
                  <span v-else class="texto-apagado">—</span>
                </td>
              </tr>
            </template>

            <tr v-if="!gruposPorArea.length">
              <td :colspan="periodosVisibles.length + 3">
                {{
                  modoCurso
                    ? 'Este curso aún no tiene competencias evaluables en este periodo.'
                    : 'Los cursos del estudiante aún no tienen competencias configuradas.'
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="libreta__nota">
        <Info :size="15" aria-hidden="true" />
        Muestra solo los resultados oficiales guardados: el docente los consolida al cerrar su
        curso.
      </p>
    </section>

    <!-- SECCIONES COMPLEMENTARIAS: Asistencia, Comportamiento y Apreciaciones (Tutor / Director) -->
    <section v-if="!modoCurso" class="libreta__panel libreta__panel--adicionales" aria-label="Asistencia y Comportamiento">
      <!-- 1. Resumen de asistencia del estudiante (Imagen 1) -->
      <div class="libreta__subseccion-asistencia">
        <header class="libreta__panel-cabecera">
          <h4>Resumen de asistencia del estudiante</h4>
          <p>Consolidado de inasistencias y tardanzas registradas por periodo académico.</p>
        </header>
        <div class="libreta__tabla libreta__tabla--asistencia-oficial">
          <table class="libreta__tabla-asistencia-minedu">
            <thead>
              <tr>
                <th rowspan="2" class="centro libreta__th-periodo-asistencia">Periodo</th>
                <th colspan="2" class="centro libreta__th-grupo-inasistencias">Inasistencias</th>
                <th colspan="2" class="centro libreta__th-grupo-tardanzas">Tardanzas</th>
              </tr>
              <tr>
                <th class="centro">Justificadas</th>
                <th class="centro">Injustificadas</th>
                <th class="centro">Justificadas</th>
                <th class="centro">Injustificadas</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="periodo in periodosVisibles" :key="periodo.id">
                <td class="centro libreta__td-periodo-numero">
                  <strong>{{ periodo.orden }}</strong>
                </td>
                <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.inasistenciasJustificadas ?? 0 }}</td>
                <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.inasistenciasInjustificadas ?? 0 }}</td>
                <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.tardanzasJustificadas ?? 0 }}</td>
                <td class="centro">{{ obtenerAsistenciaPeriodo(periodo.id)?.tardanzasInjustificadas ?? 0 }}</td>
              </tr>
              <tr v-if="!periodosVisibles.length">
                <td colspan="5" class="centro texto-apagado">No hay periodos académicos disponibles.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 2. Comportamiento (Imagen 2 - Superior) -->
      <div class="libreta__subseccion-comportamiento">
        <div class="libreta__tabla libreta__tabla--comportamiento-oficial">
          <table class="libreta__tabla-comportamiento-minedu">
            <thead>
              <tr class="libreta__tr-comportamiento-encabezado">
                <th class="izquierda libreta__th-comportamiento-nombre">
                  COMPORTAMIENTO*
                </th>
                <th
                  v-for="periodo in periodosVisibles"
                  :key="periodo.id"
                  class="centro libreta__th-comp-columna"
                >
                  {{ etiquetaPeriodoRomano(periodo.orden, totalPeriodos) }}
                </th>
                <th class="centro libreta__th-comp-columna">Final</th>
                <th class="centro libreta__th-comp-obs">Obs.</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="izquierda libreta__td-comp-descripcion">
                  <small>*AD = Muy Bueno / A = Bueno / B = Regular / C = Deficiente</small>
                </td>
                <td
                  v-for="periodo in periodosVisibles"
                  :key="periodo.id"
                  class="centro libreta__td-comp-resultado"
                >
                  <span
                    v-if="obtenerComportamientoPeriodo(periodo.id)"
                    class="libreta__nivel"
                    :class="`libreta__nivel--${obtenerComportamientoPeriodo(periodo.id)!.toLowerCase()}`"
                  >
                    {{ obtenerComportamientoPeriodo(periodo.id) }}
                  </span>
                  <span v-else class="texto-apagado">—</span>
                </td>
                <td class="centro libreta__td-comp-resultado">
                  <span
                    v-if="comportamientoFinal"
                    class="libreta__nivel"
                    :class="`libreta__nivel--${comportamientoFinal.toLowerCase()}`"
                  >
                    {{ comportamientoFinal }}
                  </span>
                  <span v-else class="texto-apagado">—</span>
                </td>
                <td class="centro libreta__td-comp-obs-texto">
                  {{ observacionComportamiento || '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 3. Apreciaciones del tutor sobre el comportamiento del estudiante (Imagen 2 - Inferior) -->
      <div class="libreta__subseccion-apreciaciones">
        <div class="libreta__tabla libreta__tabla--apreciaciones-oficial">
          <table class="libreta__tabla-apreciaciones-minedu">
            <thead>
              <tr class="libreta__tr-apreciacion-encabezado">
                <th class="izquierda libreta__th-apreciacion-titulo-principal">
                  APRECIACIONES DEL TUTOR SOBRE EL COMPORTAMIENTO DEL ESTUDIANTE
                </th>
                <th class="centro libreta__th-apreciacion-firma">
                  FIRMA
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="periodo in periodosVisibles" :key="periodo.id">
                <td class="libreta__td-apreciacion-detalle">
                  <div class="libreta__apreciacion-item-fila">
                    <span class="libreta__apreciacion-orden-indicador">{{ periodo.orden }}ª</span>
                    <div class="libreta__apreciacion-contenido-texto">
                      {{ obtenerApreciacionPeriodo(periodo.id) || '—' }}
                    </div>
                  </div>
                </td>
                <td class="centro libreta__td-apreciacion-firma-espacio">
                  <div class="libreta__firma-cuadro-vacio"></div>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="libreta__tr-tutor-pie">
                <td colspan="2" class="libreta__td-tutor-contenedor">
                  <div class="libreta__tutor-identificacion">
                    <span class="libreta__tutor-etiqueta-fija">NOMBRE DEL TUTOR</span>
                    <strong class="libreta__tutor-nombre-completo">{{ libreta.tutor || 'Docente Tutor No Asignado' }}</strong>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>

    <LibretaDetalleModal
      v-model="modalAbierto"
      :titulo="modalTitulo"
      :descripcion="modalDescripcion"
      :periodo-etiqueta="modoBimestreFijo ? nombrePeriodoDetalle : undefined"
      :unidades="unidadesModal"
      :secciones="seccionesModal"
    >
      <template v-if="!modoCurso && !modoBimestreFijo" #filtros>
        <SelectorPeriodos v-model="periodoDetalle" :periodos="libreta.periodos" />
      </template>
    </LibretaDetalleModal>

    <!-- Plantilla fuera de la vista: es lo que se convierte en PDF al descargar. -->
    <div class="libreta__fuera" aria-hidden="true">
      <div ref="documento">
        <LibretaDocumento :libreta="libreta" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.libreta {
  display: grid;
  gap: var(--espacio-lg);
  min-width: 0;
}
.libreta__estudiante {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xl);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
}
.libreta__avatar {
  display: grid;
  flex: none;
  place-items: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  background: var(--color-primario-suave);
  color: var(--color-primario);
  font-size: 20px;
  font-weight: 700;
}
.libreta__datos {
  flex: 1 1 260px;
  min-width: 0;
}
.libreta__datos h3 {
  margin: 0;
  font-size: 22px;
}
.libreta__datos p {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.libreta__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}
.libreta__vistas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  padding: var(--espacio-xs);
  border-radius: var(--radio);
  background: var(--color-primario-suave);
}
.libreta__vista {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-lg);
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  cursor: pointer;
}
.libreta__vista--activa {
  background: var(--color-superficie);
  color: var(--color-primario);
  font-weight: 600;
}
.libreta__panel {
  display: grid;
  gap: var(--espacio-md);
  padding: var(--espacio-xl);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
}
.libreta__panel-cabecera h4 {
  margin: 0;
  font-size: 16px;
}
.libreta__panel-cabecera p {
  margin: 2px 0 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.libreta__tabla {
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  padding: var(--espacio-sm);
  background: #f1f5f9;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
  text-align: center;
  text-transform: uppercase;
}
td {
  padding: var(--espacio-sm);
  border-bottom: 1px solid var(--color-borde);
  font-size: var(--texto-secundario);
  text-align: center;
}
.izquierda {
  text-align: left;
}
small {
  display: block;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.columna-final {
  background: #eff6ff;
  color: var(--color-primario);
}
.libreta__curso-simple {
  padding-left: 20px;
}
.libreta__docente {
  color: var(--color-texto-secundario);
}
.libreta__bloqueado {
  display: inline-flex;
  gap: var(--espacio-xs);
  align-items: center;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.libreta__nota {
  display: flex;
  gap: var(--espacio-xs);
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.libreta__nota svg {
  flex: none;
  margin-top: 1px;
}
.libreta__resumen-competencias {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
}
.libreta__desempeno {
  display: grid;
  flex: 0 1 200px;
  align-content: center;
  padding: var(--espacio-md) var(--espacio-lg);
  border-radius: var(--radio);
  background: var(--color-primario-suave);
}
.libreta__desempeno span {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.libreta__desempeno strong {
  color: var(--color-primario);
  font-size: 20px;
}
.libreta__escala {
  display: grid;
  flex: 1 1 420px;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: var(--espacio-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
.libreta__escala li {
  display: flex;
  gap: var(--espacio-sm);
  padding: var(--espacio-sm);
  border-radius: var(--radio);
  background: #f8fafc;
  font-size: var(--texto-pequeno);
}
.libreta__nivel {
  display: inline-grid;
  flex: none;
  place-items: center;
  min-width: 30px;
  height: 26px;
  padding: 0 4px;
  border-radius: 6px;
  background: var(--color-primario-suave);
  color: var(--color-primario);
  font-size: var(--texto-pequeno);
  font-weight: 700;
}
.libreta__nivel--ad {
  background: #dbeafe;
  color: #1e40af;
  border: 1px solid #bfdbfe;
}
.libreta__nivel--a {
  background: #dcfce7;
  color: #166534;
  border: 1px solid #bbf7d0;
}
.libreta__nivel--b {
  background: #fef9c3;
  color: #854d0e;
  border: 1px solid #fef08a;
}
.libreta__nivel--c {
  background: #fee2e2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.libreta__td-celda {
  padding: 4px 6px;
  text-align: center;
}

.libreta__celda-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 58px;
  padding: 4px 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: #f8fafc;
  cursor: pointer;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-texto);
  transition: all 0.15s ease;
}

.libreta__celda-btn:hover {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #1d4ed8;
  transform: translateY(-1px);
  box-shadow: 0 2px 4px rgba(37, 99, 235, 0.1);
}

.libreta__celda-btn:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.libreta__celda-btn--competencia {
  background: transparent;
  padding: 2px 6px;
  min-width: auto;
}

.libreta__celda-btn--competencia:hover {
  background: #f1f5f9;
  border-color: #cbd5e1;
}

.libreta__celda-bloqueada {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: #94a3b8;
  font-size: 13px;
}

.libreta__celda-estatica {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
}

/* Tabla Oficial de Competencias (Formato CNEB / MINEDU) */
.libreta__tabla--competencias-oficial {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.libreta__th-area {
  width: 180px;
  background: #e2e8f0;
  color: #1e293b;
  font-weight: 700;
}

.libreta__col-area {
  background: #f8fafc;
  border-right: 2px solid #e2e8f0;
  border-bottom: 2px solid #e2e8f0;
  vertical-align: middle;
  text-align: center;
  padding: var(--espacio-md) var(--espacio-sm);
  width: 180px;
}

.libreta__area-nombre {
  display: block;
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  line-height: 1.4;
}

.libreta__col-competencia {
  vertical-align: middle;
}

.libreta__competencia-nombre {
  display: block;
  font-weight: 600;
  color: var(--color-texto);
  line-height: 1.3;
}

.libreta__competencia-docente {
  display: block;
  margin-top: 3px;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}

.libreta__fila-competencia:hover {
  background: #f8fafc;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.libreta__fuera {
  position: fixed;
  top: 0;
  left: -10000px;
}

/* Gráfico Curva Bimestral y Condición Académica */
.libreta-inferior-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: var(--espacio-lg);
  margin-top: var(--espacio-lg);
}
@media (max-width: 900px) {
  .libreta-inferior-grid {
    grid-template-columns: 1fr;
  }
}
.libreta-curva-card,
.libreta-condicion-card {
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
}
.libreta-curva-card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  margin-bottom: var(--espacio-md);
}
.libreta-curva-card__header h4,
.libreta-condicion-card h4 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-texto);
}
.libreta-curva-card__header p,
.libreta-condicion-card__desc {
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}
.libreta-curva-selector select {
  padding: 4px 10px;
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
  font-size: var(--texto-secundario);
  background: var(--color-superficie);
  color: var(--color-texto);
}
.libreta-curva-grafico-wrap {
  width: 100%;
  overflow: hidden;
}
.libreta-curva-svg {
  width: 100%;
  height: auto;
  max-height: 220px;
}
.libreta-curva-label-y,
.libreta-curva-label-x {
  font-size: 11px;
  fill: #64748b;
  font-weight: 600;
}
.libreta-condicion-card__badge-wrap {
  margin: var(--espacio-lg) 0;
  text-align: center;
}
.libreta-condicion-badge {
  display: inline-block;
  padding: 8px 20px;
  border-radius: 9999px;
  font-size: 14px;
  font-weight: 700;
  text-transform: uppercase;
}
.libreta-condicion--en-curso {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
}
.libreta-condicion--exonerado {
  background: #f1f5f9;
  color: #64748b;
  border: 1px dashed #94a3b8;
}
.libreta-condicion--aprobado {
  background: #ecfdf5;
  color: #059669;
  border: 1px solid #a7f3d0;
}
.libreta-condicion--desaprobado {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
}
.libreta-condicion-card__detalles {
  display: grid;
  gap: var(--espacio-sm);
  font-size: var(--texto-secundario);
}
.libreta-condicion-item {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid #f1f5f9;
  padding-bottom: 4px;
}
.libreta-condicion-item span {
  color: var(--color-texto-secundario);
}

/* Modo curso específico: Desglose jerárquico inline */
.libreta-curso-card {
  display: grid;
  gap: var(--espacio-lg);
  padding: var(--espacio-lg);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
}

.libreta-curso-card__cabecera {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md);
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
}

.libreta-curso-card__etiqueta {
  display: inline-block;
  font-size: var(--texto-pequeno);
  font-weight: 600;
  text-transform: uppercase;
  color: var(--color-primario);
}

.libreta-curso-card__titulo {
  margin: 2px 0 4px;
  font-size: 20px;
  color: var(--color-texto);
}

.libreta-curso-card__docente {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.libreta-curso-card__periodo-badge {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.libreta-curso-card__periodo-nombre {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 9999px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: var(--texto-pequeno);
  font-weight: 600;
}

.libreta-curso-card__nota-bimestre {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}

.libreta-curso-card__nota-lbl {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.libreta-desglose {
  display: grid;
  gap: var(--espacio-md);
}

.libreta-desglose__cabecera h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--color-texto);
}

.libreta-desglose__cabecera p {
  margin: 2px 0 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.libreta-desglose__vacio {
  padding: var(--espacio-xl);
  border: 1px dashed var(--color-borde);
  border-radius: var(--radio);
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
  text-align: center;
}

.libreta-unidades-lista {
  display: grid;
  gap: var(--espacio-md);
}

.libreta-unidad-acordion {
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  overflow: hidden;
  background: var(--color-superficie);
}

.libreta-unidad-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  border: 0;
  background: #f8fafc;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease;
}

.libreta-unidad-header:hover {
  background: #f1f5f9;
}

.libreta-unidad-header__izq {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}

.libreta-unidad-icono {
  color: var(--color-texto-secundario);
  flex-shrink: 0;
}

.libreta-unidad-titulo {
  font-weight: 700;
  font-size: 14px;
  color: var(--color-primario);
  text-transform: uppercase;
}

.libreta-unidad-peso {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-unidad-header__der {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  flex-shrink: 0;
}

.libreta-unidad-resultado {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-unidad-resultado strong {
  font-size: 15px;
  color: var(--color-texto);
  margin-left: 4px;
}

.libreta-unidad-sin-resultado {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  font-style: italic;
}

.libreta-hojas-lista {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--color-borde);
}

.libreta-hoja-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-superficie);
}

.libreta-hoja-item:last-child {
  border-bottom: 0;
}

.libreta-hoja-item__info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.libreta-hoja-item__titulo {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-texto);
}

.libreta-hoja-item__descripcion {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.libreta-hoja-item__detalles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.libreta-hoja-item__peso-porcentaje strong {
  color: var(--color-primario);
}

.libreta-hoja-item__separador {
  color: #cbd5e1;
}

.libreta-hoja-item__competencia {
  color: var(--color-texto-secundario);
}

.libreta-hoja-item__fecha {
  color: var(--color-texto-secundario);
}

.libreta-hoja-item__nota {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.libreta-hoja-item--vacia {
  padding: var(--espacio-md);
  text-align: center;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

/* ==========================================================================
   Secciones Complementarias MINEDU: Asistencia, Comportamiento y Apreciaciones
   ========================================================================== */
.libreta__panel--adicionales {
  display: grid;
  gap: var(--espacio-xl);
  margin-top: var(--espacio-md);
}

.libreta__subseccion-asistencia,
.libreta__subseccion-comportamiento,
.libreta__subseccion-apreciaciones {
  display: grid;
  gap: var(--espacio-sm);
}

.libreta__tabla-asistencia-minedu,
.libreta__tabla-comportamiento-minedu,
.libreta__tabla-apreciaciones-minedu {
  width: 100%;
  border-collapse: collapse;
  border: 1.5px solid #334155;
  background: var(--color-superficie);
}

.libreta__tabla-asistencia-minedu th,
.libreta__tabla-asistencia-minedu td,
.libreta__tabla-comportamiento-minedu th,
.libreta__tabla-comportamiento-minedu td,
.libreta__tabla-apreciaciones-minedu th,
.libreta__tabla-apreciaciones-minedu td {
  border: 1px solid #334155;
  padding: 8px 12px;
  font-size: 13px;
}

/* Tabla 1: Asistencia */
.libreta__th-periodo-asistencia {
  width: 90px;
  background: #f1f5f9;
  font-weight: 700;
}

.libreta__th-grupo-inasistencias,
.libreta__th-grupo-tardanzas {
  background: #f1f5f9;
  font-weight: 700;
}

.libreta__tabla-asistencia-minedu thead tr:last-child th {
  background: #f8fafc;
  font-weight: 600;
  font-size: 12px;
}

.libreta__td-periodo-numero {
  background: #f8fafc;
}

/* Tabla 2: Comportamiento */
.libreta__tr-comportamiento-encabezado th {
  background: #bfdbfe;
  color: #1e3a8a;
  font-weight: 700;
}

.libreta__th-comportamiento-nombre {
  width: 50%;
}

.libreta__th-comp-columna {
  width: 80px;
}

.libreta__th-comp-obs {
  width: 120px;
}

.libreta__td-comp-descripcion {
  font-size: 11px;
  color: #334155;
  background: #f8fafc;
}

.libreta__td-comp-resultado {
  height: 40px;
}

.libreta__td-comp-obs-texto {
  font-size: 12px;
  color: #475569;
}

/* Tabla 3: Apreciaciones */
.libreta__tr-apreciacion-encabezado th {
  background: #bfdbfe;
  color: #1e3a8a;
  font-weight: 700;
}

.libreta__th-apreciacion-firma {
  width: 200px;
}

.libreta__td-apreciacion-detalle {
  padding: 10px 14px;
}

.libreta__apreciacion-item-fila {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.libreta__apreciacion-orden-indicador {
  font-weight: 700;
  font-size: 13px;
  color: #1e3a8a;
  min-width: 24px;
}

.libreta__apreciacion-contenido-texto {
  flex: 1;
  font-size: 13px;
  color: #1e293b;
  line-height: 1.4;
  min-height: 36px;
}

.libreta__td-apreciacion-firma-espacio {
  width: 200px;
  vertical-align: middle;
  background: #fcfcfd;
}

.libreta__firma-cuadro-vacio {
  width: 140px;
  height: 42px;
  margin: 0 auto;
  border-bottom: 1px dashed #94a3b8;
}

.libreta__tr-tutor-pie td {
  background: #f8fafc;
  padding: 10px 14px;
}

.libreta__tutor-identificacion {
  display: flex;
  align-items: center;
  gap: 12px;
}

.libreta__tutor-etiqueta-fija {
  background: #bfdbfe;
  color: #1e3a8a;
  font-weight: 700;
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 4px;
  letter-spacing: 0.5px;
}

.libreta__tutor-nombre-completo {
  font-size: 14px;
  color: #0f172a;
}
</style>
