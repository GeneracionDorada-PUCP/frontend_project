<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import ConfirmarCierreCursoModal from '../components/evaluaciones/ConfirmarCierreCursoModal.vue';
import CursoNotasDetalle from '../components/evaluaciones/CursoNotasDetalle.vue';
import TarjetaCursoNotas from '../components/evaluaciones/TarjetaCursoNotas.vue';
import { finalizacionCursoService } from '../services/finalizacionCursoService';
import { useEvaluacionesNotasStore } from '../stores/evaluacionesNotasStore';
import type { ResumenCursoNotas } from '../types/EvaluacionesNotas';
import { etiquetaPeriodo } from '../utils/periodosEtiquetas';

/**
 * Evaluaciones y notas del docente: resumen de sus cursos por bimestre y entrada al registro de
 * notas y a la libreta de cada curso. El cierre del curso se habilita desde su tarjeta.
 */
const store = useEvaluacionesNotasStore();
const route = useRoute();
const toast = useToast();
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const filtro = ref('');
const cursoAbierto = ref<ResumenCursoNotas | null>(null);
const pestanaInicial = ref<'registro' | 'competencias'>('registro');
const cursoACerrar = ref<ResumenCursoNotas | null>(null);
const confirmacionAbierta = ref(false);
const finalizando = ref(false);

const cursosFiltrados = computed(() => {
  const termino = filtro.value.trim().toLocaleLowerCase();
  return store.cursos.filter(
    (curso) =>
      !termino ||
      `${curso.curso} ${curso.grado} ${curso.seccion}`.toLocaleLowerCase().includes(termino),
  );
});
const estadosCompetenciasSeguros = computed(() => store.estadosCompetencias ?? {});
const opcionesAnios = computed(() =>
  store.anios.map((anio) => ({ valor: anio.id, etiqueta: String(anio.anio) })),
);
const opcionesPeriodos = computed(() =>
  store.periodos.map((periodo) => ({
    valor: periodo.id,
    etiqueta: `${etiquetaPeriodo(periodo.orden, store.periodos.length)} · ${
      { ABIERTO: 'En curso', CERRADO: 'Cerrado', POR_ABRIR: 'Por abrir' }[periodo.estado]
    }`,
  })),
);
const periodoEnCurso = computed(() =>
  store.periodoEnCurso
    ? etiquetaPeriodo(store.periodoEnCurso.orden, store.periodos.length)
    : 'Ninguno',
);
const nombrePeriodoCierre = computed(() =>
  cursoACerrar.value ? etiquetaPeriodo(cursoACerrar.value.periodoOrden, store.periodos.length) : '',
);
const anioActivo = computed(() => store.anioSeleccionado?.estado === 'ACTIVO');

async function ejecutar(accion: () => Promise<void>): Promise<void> {
  limpiarError();
  try {
    await accion();
  } catch (error) {
    manejarError(error);
  }
}

function handleCambiarAnio(valor: string | number | null): void {
  if (typeof valor === 'string') {
    void ejecutar(() => store.seleccionarAnio(valor));
  }
}

function handleCambiarPeriodo(valor: string | number | null): void {
  if (typeof valor === 'string') {
    void ejecutar(() => store.seleccionarPeriodo(valor));
  }
}

function handleVolverDelCurso(): void {
  cursoAbierto.value = null;
  pestanaInicial.value = 'registro';
  void ejecutar(() => store.cargarCursos(true));
}

function handlePedirCierre(curso: ResumenCursoNotas): void {
  cursoACerrar.value = curso;
  confirmacionAbierta.value = true;
}

function handleAbrirCompetencias(curso: ResumenCursoNotas): void {
  pestanaInicial.value = 'competencias';
  cursoAbierto.value = curso;
}

async function abrirCursoDesdeRuta(): Promise<void> {
  const asignacionCursoId =
    typeof route.query.asignacionCursoId === 'string' ? route.query.asignacionCursoId : null;
  if (!asignacionCursoId) {
    return;
  }

  const anioId = typeof route.query.anioId === 'string' ? route.query.anioId : null;
  const periodoId = typeof route.query.periodoId === 'string' ? route.query.periodoId : null;
  if (anioId && anioId !== store.anioId) {
    await store.seleccionarAnio(anioId);
  }
  if (periodoId && periodoId !== store.periodoId) {
    await store.seleccionarPeriodo(periodoId);
  }

  const curso = store.cursos.find((item) => item.asignacionCursoId === asignacionCursoId);
  if (!curso) {
    return;
  }
  pestanaInicial.value = route.query.tab === 'competencias' ? 'competencias' : 'registro';
  cursoAbierto.value = curso;
}

async function handleConfirmarCierre(): Promise<void> {
  const curso = cursoACerrar.value;
  if (!curso || finalizando.value) {
    return;
  }
  finalizando.value = true;
  limpiarError();
  try {
    await finalizacionCursoService.finalizar(curso.asignacionCursoId, curso.periodoAcademicoId);
    toast.exito(`${curso.curso} quedó cerrado para el ${nombrePeriodoCierre.value}.`);
    confirmacionAbierta.value = false;
    await store.cargarCursos(true);
  } catch (error) {
    // Algo cambió desde la validación: se informa y se actualizan las tarjetas.
    confirmacionAbierta.value = false;
    manejarError(error);
    await store.cargarCursos(true).catch(() => undefined);
  } finally {
    finalizando.value = false;
  }
}

onMounted(() =>
  void ejecutar(async () => {
    await store.inicializar();
    await abrirCursoDesdeRuta();
  }),
);
</script>

<template>
  <section class="evaluaciones academico-pagina">
    <PageHeader
      titulo="Evaluaciones y notas"
      subtitulo="Registra las calificaciones de tus cursos asignados y completa el cierre del periodo académico."
    >
      <template #acciones>
        <div class="evaluaciones__contadores">
          <div class="academico-contador">
            <span>Total asignados:</span><strong>{{ store.cursos.length }} cursos</strong>
          </div>
          <div class="academico-contador">
            <span>En curso:</span><strong>{{ periodoEnCurso }}</strong>
          </div>
        </div>
      </template>
    </PageHeader>

    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">{{ mensaje }}</BaseAlerta>

    <CursoNotasDetalle
      v-if="cursoAbierto"
      :curso-inicial="cursoAbierto"
      :pestana-inicial="pestanaInicial"
      :periodos="store.periodos"
      :anio-activo="anioActivo"
      @volver="handleVolverDelCurso"
    />

    <template v-else>
      <div class="evaluaciones__filtros academico-panel">
        <div class="evaluaciones__busqueda">
          <BaseInput
            v-model="filtro"
            tipo="search"
            etiqueta="Buscar curso"
            placeholder="Filtrar por nombre o sección…"
          />
        </div>
        <div class="evaluaciones__selector">
          <BaseSelect
            :model-value="store.anioId"
            etiqueta="Año lectivo"
            :opciones="opcionesAnios"
            placeholder="Sin años"
            @update:model-value="handleCambiarAnio"
          />
        </div>
        <div class="evaluaciones__selector evaluaciones__selector--periodo">
          <BaseSelect
            :model-value="store.periodoId"
            etiqueta="Periodo"
            :opciones="opcionesPeriodos"
            placeholder="Sin periodos"
            @update:model-value="handleCambiarPeriodo"
          />
        </div>
      </div>

      <BaseLoader v-if="store.cargando" texto="Cargando cursos asignados…" tamano="seccion" />
      <div v-else class="evaluaciones__lista">
        <TarjetaCursoNotas
          v-for="curso in cursosFiltrados"
          :key="curso.asignacionCursoId"
          :curso="curso"
          :validacion="store.validaciones[curso.asignacionCursoId]"
          :estado-competencias="estadosCompetenciasSeguros[curso.asignacionCursoId]"
          @abrir="cursoAbierto = curso"
          @abrir-competencias="handleAbrirCompetencias(curso)"
          @cerrar="handlePedirCierre(curso)"
        />
        <BaseEstadoVacio
          v-if="!cursosFiltrados.length && !mensaje"
          class="academico-panel"
          mensaje="No hay cursos o secciones asignados en este periodo."
        />
      </div>
    </template>

    <ConfirmarCierreCursoModal
      v-if="cursoACerrar"
      v-model="confirmacionAbierta"
      :curso="cursoACerrar"
      :validacion="store.validaciones[cursoACerrar.asignacionCursoId] ?? null"
      :periodo-nombre="nombrePeriodoCierre"
      :finalizando="finalizando"
      @confirmar="handleConfirmarCierre"
    />
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
.evaluaciones__contadores {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}
.evaluaciones__filtros {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-lg);
  align-items: flex-end;
  padding: var(--espacio-lg) var(--espacio-xl);
}
.evaluaciones__busqueda {
  flex: 1 1 280px;
  min-width: 0;
}
.evaluaciones__selector {
  flex: 0 1 140px;
  min-width: 120px;
}
.evaluaciones__selector--periodo {
  flex-basis: 240px;
}
.evaluaciones__lista {
  display: grid;
  gap: var(--espacio-lg);
}
.evaluaciones__vacio {
  padding: var(--espacio-xxl);
  color: var(--color-texto-secundario);
  text-align: center;
}
</style>
