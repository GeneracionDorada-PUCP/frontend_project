<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { ArrowLeft, BookOpen, FilePlus2, Plus, Users } from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import EntregableResumenPonderaciones from '../components/entregables/EntregableResumenPonderaciones.vue';
import EntregableConfirmacion from '../components/entregables/EntregableConfirmacion.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregableEliminarConfirmacion from '../components/entregables/EntregableEliminarConfirmacion.vue';
import EntregablePublicarConfirmacion from '../components/entregables/EntregablePublicarConfirmacion.vue';
import EntregableFormulario from '../components/entregables/EntregableFormulario.vue';
import EntregablePonderaciones from '../components/entregables/EntregablePonderaciones.vue';
import EntregableArbol from '../components/entregables/EntregableArbol.vue';
import {
  construirJerarquiaEntregables,
  obtenerRutaEntregable,
} from '../utils/jerarquiaEntregables';
import { useEntregablesStore } from '../stores/entregablesStore';
import { restriccionCrearSubentregable } from '../utils/creacionSubentregables';
import { entregablesService } from '../services/entregablesService';
import {
  periodoAcademicoService,
  type ContextoPeriodoAcademico,
  ErrorContextoPeriodo,
} from '../services/periodoAcademicoService';
import type { CursoAsignado } from '../types/EntregablesApi';
import type {
  DatosFormularioEntregable,
  EditarEntregablePayload,
  Entregable,
  PonderacionEntregable,
  ContextoPadreEntregable,
} from '../types/Entregable';

const route = useRoute();
const entregablesStore = useEntregablesStore();

const { entregables, resumen, cargando, mensajeError, errorResumen, avisoRegistro } =
  storeToRefs(entregablesStore);
const asignacion = ref<CursoAsignado | null>(null);
const contextoPeriodo = ref<ContextoPeriodoAcademico | null>(null);
const periodoId = computed(() => contextoPeriodo.value?.periodo.id ?? '');
const cargandoContexto = ref(true);
const { mensaje: errorContexto, manejarError, limpiarError } = useErrorApi();
const periodoSeleccionado = computed(() => contextoPeriodo.value?.periodo);
const puedeEditarPeriodo = computed(() => contextoPeriodo.value?.puedeEditar === true);

type PasoRegistro = 'cerrado' | 'formulario' | 'confirmacion';

const pasoRegistro = ref<PasoRegistro>('cerrado');

const borrador = ref<DatosFormularioEntregable | null>(null);
const padreCreacion = ref<(ContextoPadreEntregable & { id: string }) | null>(null);
const revelarId = ref<string | null>(null);

const entregableSeleccionadoId = ref<string | null>(null);
const ponderacionesAbiertas = ref(false);
const edicionId = ref<string | null>(null);
const retornoEdicionId = ref<string | null>(null);
const edicionesPendientes = ref<Record<string, DatosFormularioEntregable>>({});
const eliminacionId = ref<string | null>(null);
const retornoEliminacionId = ref<string | null>(null);
const publicacionId = ref<string | null>(null);
const retornoPublicacionId = ref<string | null>(null);

function handleVerDetalle(entregable: Entregable): void {
  entregableSeleccionadoId.value = entregable.id;
}

function handleCerrarDetalle(): void {
  entregableSeleccionadoId.value = null;
}

const cursoSeleccionado = computed(() => {
  const curso = asignacion.value;
  if (!curso) return null;
  return {
    ...curso,
    periodoAcademicoId: periodoSeleccionado.value?.id ?? '',
    periodoNombre: periodoSeleccionado.value
      ? `Periodo ${periodoSeleccionado.value.orden}`
      : 'Sin periodo disponible',
  };
});

const estadoPeriodo = computed(() => periodoSeleccionado.value?.estado ?? null);
const entregablesRaiz = computed(() =>
  entregables.value.filter(
    (entregable) =>
      entregable.entregablePadreId === null &&
      entregable.asignacionCursoId === cursoSeleccionado.value?.id &&
      entregable.periodoAcademicoId === cursoSeleccionado.value?.periodoAcademicoId,
  ),
);
const jerarquia = computed(() =>
  construirJerarquiaEntregables(
    entregables.value.filter(
      (item) =>
        item.asignacionCursoId === cursoSeleccionado.value?.id &&
        item.periodoAcademicoId === periodoId.value,
    ),
  ),
);
const nodoSeleccionado = computed(() =>
  jerarquia.value.porId.get(entregableSeleccionadoId.value ?? ''),
);
const entregableSeleccionado = computed(() => nodoSeleccionado.value?.entregable ?? null);
const rutaSeleccionada = computed(() =>
  obtenerRutaEntregable(jerarquia.value, entregableSeleccionadoId.value ?? ''),
);
const participacionEnPadre = computed(() => {
  const pendientes = resumen.value?.entregables.flatMap((item) => item.subEntregables ?? []) ?? [];
  const vistos = new Set<string>();
  while (pendientes.length) {
    const item = pendientes.pop()!;
    if (vistos.has(item.id)) continue;
    vistos.add(item.id);
    if (item.id === entregableSeleccionadoId.value) return item.porcentajeEnPadre;
    pendientes.push(...(item.subEntregables ?? []));
  }
  return null;
});
const contextoCreacion = computed(() => ({
  asignacionCursoId: cursoSeleccionado.value?.id ?? '',
  periodoAcademicoId: periodoId.value,
  estadoPeriodo: estadoPeriodo.value,
}));
const puedeAgregarHijo = computed(
  () =>
    !cargando.value &&
    puedeEditarPeriodo.value &&
    restriccionCrearSubentregable(nodoSeleccionado.value?.entregable, contextoCreacion.value) ===
      null,
);

function handleAgregarSubentregable(): void {
  const padre = nodoSeleccionado.value;
  if (!padre || !puedeAgregarHijo.value) return;
  padreCreacion.value = {
    id: padre.entregable.id,
    nombre: padre.entregable.nombre,
    nivelHijo: padre.nivel + 1,
  };
  entregablesStore.mensajeError = null;
  borrador.value = null;
  entregableSeleccionadoId.value = null;
  pasoRegistro.value = 'formulario';
}
const entregableEnEdicion = computed(
  () => jerarquia.value.porId.get(edicionId.value ?? '')?.entregable,
);
const rutaEdicion = computed(() => obtenerRutaEntregable(jerarquia.value, edicionId.value ?? ''));
const puedeEditarNodo = computed(
  () =>
    puedeEditarPeriodo.value &&
    !cargando.value &&
    entregableSeleccionado.value?.estado === 'BORRADOR',
);
const puedePublicarNodo = computed(
  () =>
    puedeEditarPeriodo.value &&
    !cargando.value &&
    entregableSeleccionado.value?.estado === 'BORRADOR' &&
    nodoSeleccionado.value?.hijos.length === 0,
);
const valoresEdicion = computed<DatosFormularioEntregable | null>(() => {
  const item = entregableEnEdicion.value;
  return item ? { ...(edicionesPendientes.value[item.id] ?? item), peso: item.peso } : null;
});
const entregableAEliminar = computed(
  () => jerarquia.value.porId.get(eliminacionId.value ?? '')?.entregable,
);
const rutaEliminacion = computed(() =>
  obtenerRutaEntregable(jerarquia.value, eliminacionId.value ?? ''),
);

function handleEliminar(entregable: Entregable): void {
  const actual = jerarquia.value.porId.get(entregable.id)?.entregable;
  if (cargando.value || !puedeEditarPeriodo.value || actual?.estado !== 'BORRADOR') return;
  retornoEliminacionId.value = entregableSeleccionadoId.value === actual.id ? actual.id : null;
  entregablesStore.mensajeError = null;
  entregableSeleccionadoId.value = null;
  eliminacionId.value = actual.id;
}

function handleCancelarEliminacion(): void {
  if (cargando.value) return;
  if (retornoEliminacionId.value) entregableSeleccionadoId.value = retornoEliminacionId.value;
  retornoEliminacionId.value = null;
  eliminacionId.value = null;
  entregablesStore.mensajeError = null;
}

async function handleConfirmarEliminacion(): Promise<void> {
  const actual = entregableAEliminar.value;
  if (!actual || actual.estado !== 'BORRADOR' || cargando.value || !puedeEditarPeriodo.value)
    return;
  const eliminado = await entregablesStore.eliminar(actual.id);
  if (
    eliminado &&
    eliminacionId.value === actual.id &&
    cursoSeleccionado.value?.id === actual.asignacionCursoId &&
    periodoId.value === actual.periodoAcademicoId
  ) {
    eliminacionId.value = null;
    entregableSeleccionadoId.value =
      actual.entregablePadreId && jerarquia.value.porId.has(actual.entregablePadreId)
        ? actual.entregablePadreId
        : null;
    retornoEliminacionId.value = null;
    delete edicionesPendientes.value[actual.id];
  }
}

const entregableAPublicar = computed(
  () => jerarquia.value.porId.get(publicacionId.value ?? '')?.entregable,
);
const rutaPublicacion = computed(() =>
  obtenerRutaEntregable(jerarquia.value, publicacionId.value ?? ''),
);

function handlePublicar(entregable: Entregable): void {
  const actual = jerarquia.value.porId.get(entregable.id)?.entregable;
  const nodo = jerarquia.value.porId.get(entregable.id);
  if (
    cargando.value ||
    !puedeEditarPeriodo.value ||
    actual?.estado !== 'BORRADOR' ||
    !nodo ||
    nodo.hijos.length > 0
  )
    return;
  retornoPublicacionId.value = entregableSeleccionadoId.value === actual.id ? actual.id : null;
  entregablesStore.mensajeError = null;
  entregableSeleccionadoId.value = null;
  publicacionId.value = actual.id;
}

function handleCancelarPublicacion(): void {
  if (cargando.value) return;
  if (retornoPublicacionId.value) entregableSeleccionadoId.value = retornoPublicacionId.value;
  retornoPublicacionId.value = null;
  publicacionId.value = null;
  entregablesStore.mensajeError = null;
}

async function handleConfirmarPublicacion(): Promise<void> {
  const actual = entregableAPublicar.value;
  if (!actual || actual.estado !== 'BORRADOR' || cargando.value || !puedeEditarPeriodo.value)
    return;
  const publicado = await entregablesStore.publicar(actual.id);
  if (
    publicado &&
    publicacionId.value === actual.id &&
    cursoSeleccionado.value?.id === actual.asignacionCursoId &&
    periodoId.value === actual.periodoAcademicoId
  ) {
    publicacionId.value = null;
    if (retornoPublicacionId.value) entregableSeleccionadoId.value = retornoPublicacionId.value;
    retornoPublicacionId.value = null;
    delete edicionesPendientes.value[actual.id];
  }
}

function handleEditar(entregable: Entregable): void {
  const actual = jerarquia.value.porId.get(entregable.id)?.entregable;
  if (cargando.value || !puedeEditarPeriodo.value || actual?.estado !== 'BORRADOR') return;
  retornoEdicionId.value = entregableSeleccionadoId.value === actual.id ? actual.id : null;
  entregablesStore.mensajeError = null;
  entregableSeleccionadoId.value = null;
  edicionId.value = actual.id;
}

function handleCancelarEdicion(datos?: DatosFormularioEntregable): void {
  if (cargando.value) return;
  if (edicionId.value && datos) edicionesPendientes.value[edicionId.value] = { ...datos };
  if (retornoEdicionId.value) entregableSeleccionadoId.value = retornoEdicionId.value;
  retornoEdicionId.value = null;
  edicionId.value = null;
  entregablesStore.mensajeError = null;
}

async function handleGuardarEdicion(datos: EditarEntregablePayload): Promise<void> {
  const actual = entregableEnEdicion.value;
  if (!actual || actual.estado !== 'BORRADOR' || cargando.value || !puedeEditarPeriodo.value)
    return;
  const guardado = await entregablesStore.editar(actual.id, datos);
  if (
    guardado &&
    edicionId.value === actual.id &&
    cursoSeleccionado.value?.id === actual.asignacionCursoId &&
    periodoId.value === actual.periodoAcademicoId
  ) {
    delete edicionesPendientes.value[actual.id];
    edicionId.value = null;
    if (retornoEdicionId.value) entregableSeleccionadoId.value = retornoEdicionId.value;
    retornoEdicionId.value = null;
  }
}
const busquedaEntregables = ref('');

function cerrarModales(): void {
  busquedaEntregables.value = '';
  pasoRegistro.value = 'cerrado';
  borrador.value = null;
  padreCreacion.value = null;
  revelarId.value = null;
  entregableSeleccionadoId.value = null;
  ponderacionesAbiertas.value = false;
  edicionId.value = null;
  retornoEdicionId.value = null;
  edicionesPendientes.value = {};
  eliminacionId.value = null;
  retornoEliminacionId.value = null;
  publicacionId.value = null;
  retornoPublicacionId.value = null;
}

watch(
  () => route.params.asignacionCursoId,
  async (id, _anterior, onCleanup) => {
    let vigente = true;
    onCleanup(() => {
      vigente = false;
    });
    cerrarModales();
    entregablesStore.limpiar();
    asignacion.value = null;
    contextoPeriodo.value = null;
    cargandoContexto.value = true;
    limpiarError();
    try {
      const cursos = await entregablesService.listarCursos();
      if (!vigente) return;
      const curso = cursos.find((c) => c.id === String(id ?? ''));
      if (!curso) return;
      asignacion.value = curso;
      const contexto = await periodoAcademicoService.obtenerContexto(
        curso.anioEscolarId,
        curso.estadoAnioEscolar ?? '',
      );
      if (!vigente) return;
      contextoPeriodo.value = contexto;
    } catch (error) {
      if (vigente) {
        if (error instanceof ErrorContextoPeriodo) errorContexto.value = error.message;
        else manejarError(error);
      }
    } finally {
      if (vigente) cargandoContexto.value = false;
    }
  },
  { immediate: true },
);

function handleAbrirPonderaciones(): void {
  if (cargando.value || !puedeEditarPeriodo.value || entregablesRaiz.value.length === 0) return;
  entregablesStore.mensajeError = null;
  ponderacionesAbiertas.value = true;
}

async function handleGuardarPonderaciones(ponderaciones: PonderacionEntregable[]): Promise<void> {
  const curso = cursoSeleccionado.value;
  if (!curso || !puedeEditarPeriodo.value || cargando.value) return;
  const periodoAcademicoId = curso.periodoAcademicoId;
  const guardado = await entregablesStore.reponderar({
    asignacionCursoId: curso.id,
    periodoAcademicoId: curso.periodoAcademicoId,
    ponderaciones,
  });
  if (
    guardado &&
    cursoSeleccionado.value?.id === curso.id &&
    periodoId.value === periodoAcademicoId
  )
    ponderacionesAbiertas.value = false;
}

watch(
  [asignacion, periodoSeleccionado],

  async ([curso, periodo]) => {
    cerrarModales();
    if (!curso || !periodo) {
      entregablesStore.limpiar();
      return;
    }

    await entregablesStore.cargar(curso.id, periodo.id, periodo.estado, puedeEditarPeriodo.value);
  },
  { immediate: true },
);

function handleMostrarFormulario(): void {
  if (cargando.value || !puedeEditarPeriodo.value) return;
  entregablesStore.mensajeError = null;
  borrador.value = null;
  padreCreacion.value = null;
  pasoRegistro.value = 'formulario';
}

function handleContinuar(datos: DatosFormularioEntregable): void {
  borrador.value = { ...datos };
  pasoRegistro.value = 'confirmacion';
}

function handleVolverEditar(): void {
  pasoRegistro.value = 'formulario';
}

function handleCancelar(): void {
  if (cargando.value) return;
  if (padreCreacion.value) entregableSeleccionadoId.value = padreCreacion.value.id;
  pasoRegistro.value = 'cerrado';
  borrador.value = null;
  padreCreacion.value = null;
}

async function handleConfirmarGuardar(): Promise<void> {
  const curso = cursoSeleccionado.value;
  const datos = borrador.value;

  if (!curso || !datos || cargando.value || !puedeEditarPeriodo.value) {
    return;
  }

  const padreId = padreCreacion.value?.id ?? null;
  const padre = padreId ? jerarquia.value.porId.get(padreId)?.entregable : null;
  if (padreId) {
    const restriccion = restriccionCrearSubentregable(padre ?? undefined, contextoCreacion.value);
    if (restriccion) {
      entregablesStore.mensajeError = restriccion;
      return;
    }
  }

  const guardado = await entregablesStore.registrar({
    asignacionCursoId: padre?.asignacionCursoId ?? curso.id,
    periodoAcademicoId: padre?.periodoAcademicoId ?? curso.periodoAcademicoId,
    entregablePadreId: padreId,
    nombre: datos.nombre,
    descripcion: datos.descripcion,
    fechaLimite: datos.fechaLimite,
    peso: datos.peso,
  });

  if (
    guardado &&
    cursoSeleccionado.value?.id === curso.id &&
    periodoId.value === curso.periodoAcademicoId
  ) {
    pasoRegistro.value = 'cerrado';
    borrador.value = null;
    padreCreacion.value = null;
    if (padreId) {
      busquedaEntregables.value = '';
      revelarId.value = entregablesStore.ultimoCreadoId;
      entregableSeleccionadoId.value = entregablesStore.avisoRegistro ? null : padreId;
    }
  }
}
</script>

<template>
  <section
    v-if="cargandoContexto"
    class="academico-pagina academico-panel academico-cargando"
    role="status"
  >
    Cargando curso y periodos...
  </section>
  <section v-else-if="errorContexto" class="academico-pagina">
    <BaseAlerta tipo="error">{{ errorContexto }}</BaseAlerta>
    <RouterLink class="academico-volver" :to="{ name: 'docente-cursos-entregables' }"
      ><ArrowLeft :size="18" aria-hidden="true" />Volver a mis cursos</RouterLink
    >
  </section>
  <section v-else-if="cursoSeleccionado" class="registro-entregables academico-pagina">
    <RouterLink class="volver academico-volver" :to="{ name: 'docente-cursos-entregables' }"
      ><ArrowLeft :size="18" aria-hidden="true" />Volver a mis cursos</RouterLink
    >
    <PageHeader
      titulo="Registro de entregables"
      :subtitulo="`${cursoSeleccionado.nombre} · ${cursoSeleccionado.grado} · ${cursoSeleccionado.seccion} · ${cursoSeleccionado.periodoNombre}`"
    >
      <template #badge>
        <BaseBadgeEstado
          :estado="estadoPeriodo === 'ABIERTO' ? 'activo' : 'inactivo'"
          :etiqueta="
            estadoPeriodo === 'ABIERTO'
              ? 'Periodo abierto'
              : estadoPeriodo === 'CERRADO'
                ? 'Periodo cerrado'
                : 'Sin periodo'
          "
        />
      </template>
    </PageHeader>
    <section class="academico-panel curso-contexto" aria-label="Contexto del curso y periodo">
      <div class="curso-contexto__datos">
        <p v-if="cursoSeleccionado.areaCurricular">
          <BookOpen :size="18" aria-hidden="true" />{{ cursoSeleccionado.areaCurricular }}
        </p>
        <p>
          Año escolar <strong>{{ cursoSeleccionado.anioEscolar }}</strong>
        </p>
        <p v-if="cursoSeleccionado.estudiantesMatriculados !== undefined">
          <Users :size="18" aria-hidden="true" />{{ cursoSeleccionado.estudiantesMatriculados }}
          estudiantes matriculados
        </p>
      </div>
      <p id="periodo-entregables" role="status">
        Periodo académico: <strong>{{ cursoSeleccionado.periodoNombre }}</strong> ·
        {{ estadoPeriodo === 'ABIERTO' ? 'Abierto' : 'Cerrado' }}
      </p>
    </section>
    <BaseAlerta v-if="!puedeEditarPeriodo" tipo="advertencia">
      {{ contextoPeriodo?.aviso }}
      Estado del periodo: {{ estadoPeriodo === 'CERRADO' ? 'Cerrado' : 'No disponible' }}. La
      creación de entregables y la modificación de ponderaciones están bloqueadas.
    </BaseAlerta>
    <BaseAlerta v-if="errorResumen" tipo="error"
      >No se pudo consultar el resumen: {{ errorResumen }}</BaseAlerta
    >
    <EntregableResumenPonderaciones v-if="resumen" :resumen="resumen" />
    <section class="academico-panel academico-barra" aria-label="Administrar entregables">
      <div class="academico-barra__texto">
        <h2>Entregables del periodo</h2>
        <p class="academico-ayuda">
          {{ entregablesRaiz.length }} entregables raíz · Administra las actividades evaluativas del
          curso.
        </p>
      </div>
      <div class="acciones-listado academico-acciones">
        <BaseBoton
          v-if="entregablesRaiz.length"
          variante="secundario"
          :deshabilitado="cargando || !puedeEditarPeriodo"
          @click="handleAbrirPonderaciones"
          >Configurar ponderaciones</BaseBoton
        >
        <BaseBoton
          :icono="Plus"
          :deshabilitado="cargando || !puedeEditarPeriodo"
          @click="handleMostrarFormulario"
          >Crear entregable</BaseBoton
        >
      </div>
    </section>
    <BaseInput
      v-if="entregablesRaiz.length"
      id="buscar-entregable"
      v-model="busquedaEntregables"
      tipo="search"
      etiqueta="Buscar entregable"
      placeholder="Buscar por nombre o descripción..."
    />
    <BaseAlerta v-if="mensajeError" tipo="error">{{ mensajeError }}</BaseAlerta>
    <BaseAlerta v-if="avisoRegistro" tipo="advertencia">
      {{ avisoRegistro }}
      <BaseBoton
        variante="secundario"
        :deshabilitado="cargando"
        @click="entregablesStore.actualizarListado()"
        >Actualizar listado</BaseBoton
      >
    </BaseAlerta>
    <BaseAlerta v-for="error in jerarquia.errores" :key="error" tipo="error">{{
      error
    }}</BaseAlerta>
    <div
      v-if="cargando && !entregables.length"
      class="academico-panel academico-cargando"
      role="status"
    >
      Cargando entregables...
    </div>
    <BaseEstadoVacio
      v-else-if="!periodoSeleccionado"
      class="academico-panel"
      mensaje="Sin periodos disponibles"
      descripcion="No se encontraron periodos académicos para el año de esta asignación."
    />
    <BaseEstadoVacio
      v-else-if="entregablesRaiz.length === 0 && !jerarquia.errores.length"
      class="academico-panel"
      :icono="FilePlus2"
      mensaje="No hay entregables creados para este periodo"
      descripcion="Crea un entregable para organizar las evaluaciones. Su peso relativo podrá ajustarse después."
    />
    <EntregableArbol
      v-else
      :jerarquia="jerarquia"
      :busqueda="busquedaEntregables"
      :revelar-id="revelarId"
      :editable="puedeEditarPeriodo"
      @ver-detalle="handleVerDetalle"
      @editar="handleEditar"
      @eliminar="handleEliminar"
      @publicar="handlePublicar"
      @limpiar-busqueda="busquedaEntregables = ''"
    />
    <EntregableFormulario
      v-if="pasoRegistro === 'formulario' && cursoSeleccionado"
      :valores-iniciales="borrador"
      :padre="padreCreacion"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      @continuar="handleContinuar"
      @cancelar="handleCancelar"
    />

    <EntregableConfirmacion
      v-if="pasoRegistro === 'confirmacion' && cursoSeleccionado && borrador"
      :datos="borrador"
      :padre="padreCreacion"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleConfirmarGuardar"
      @volver-editar="handleVolverEditar"
      @cancelar="handleCancelar"
    />

    <EntregableFormulario
      v-if="entregableEnEdicion && cursoSeleccionado"
      :key="entregableEnEdicion.id"
      modo="editar"
      :ruta="rutaEdicion"
      :valores-iniciales="valoresEdicion"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @guardar="handleGuardarEdicion"
      @cancelar="handleCancelarEdicion"
    />

    <EntregablePonderaciones
      v-if="ponderacionesAbiertas"
      :entregables="entregablesRaiz"
      :curso-nombre="`${cursoSeleccionado.nombre} — ${cursoSeleccionado.grado} ${cursoSeleccionado.seccion}`"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :periodo-activo="puedeEditarPeriodo"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleGuardarPonderaciones"
      @cancelar="ponderacionesAbiertas = false"
    />

    <EntregableEliminarConfirmacion
      v-if="entregableAEliminar && cursoSeleccionado"
      :entregable="entregableAEliminar"
      :ruta="rutaEliminacion"
      :curso-nombre="`${cursoSeleccionado.nombre} · ${cursoSeleccionado.seccion}`"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleConfirmarEliminacion"
      @cancelar="handleCancelarEliminacion"
    />

    <EntregablePublicarConfirmacion
      v-if="entregableAPublicar && cursoSeleccionado"
      :entregable="entregableAPublicar"
      :ruta="rutaPublicacion"
      :curso-nombre="`${cursoSeleccionado.nombre} · ${cursoSeleccionado.seccion}`"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleConfirmarPublicacion"
      @cancelar="handleCancelarPublicacion"
    />

    <EntregableDetalle
      v-if="entregableSeleccionado"
      :entregable="entregableSeleccionado"
      :ruta="rutaSeleccionada"
      :hijos="nodoSeleccionado?.hijos.map((nodo) => nodo.entregable) ?? []"
      :puede-agregar-hijo="puedeAgregarHijo"
      :puede-editar="puedeEditarNodo"
      :puede-eliminar="puedeEditarNodo"
      :puede-publicar="puedePublicarNodo"
      :porcentaje-en-padre="participacionEnPadre"
      :seccion-nombre="`${cursoSeleccionado.grado} ${cursoSeleccionado.seccion}`"
      :estado-periodo="estadoPeriodo"
      :curso-nombre="cursoSeleccionado.nombre"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      @cerrar="handleCerrarDetalle"
      @navegar="handleVerDetalle"
      @agregar-subentregable="handleAgregarSubentregable"
      @editar="entregableSeleccionado && handleEditar(entregableSeleccionado)"
      @eliminar="entregableSeleccionado && handleEliminar(entregableSeleccionado)"
      @publicar="entregableSeleccionado && handlePublicar(entregableSeleccionado)"
    />
  </section>
  <section v-else class="academico-pagina">
    <PageHeader titulo="Curso no encontrado" />
    <BaseEstadoVacio
      class="academico-panel"
      :icono="BookOpen"
      mensaje="No existe una asignación con el identificador solicitado."
    />
    <RouterLink class="academico-volver" :to="{ name: 'docente-cursos-entregables' }"
      ><ArrowLeft :size="18" aria-hidden="true" />Volver a mis cursos</RouterLink
    >
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
.curso-contexto {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(240px, 320px);
  align-items: center;
  gap: var(--espacio-xxl);
}
.curso-contexto__datos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md) var(--espacio-xxl);
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.curso-contexto__datos p {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
}
.curso-contexto__datos svg {
  flex-shrink: 0;
  color: var(--color-primario);
}
@media (max-width: 767px) {
  .curso-contexto {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
