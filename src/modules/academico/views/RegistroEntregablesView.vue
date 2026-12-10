<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import {
  BookOpen,
  Briefcase,
  ChartColumn,
  ChevronDown,
  ChevronUp,
  Eye,
  FilePlus2,
  FileText,
  FlaskConical,
  Folder,
  Microscope,
  Plus,
  Scale,
  Users,
} from '@lucide/vue';

import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BotonVolver from '@/shared/components/layout/BotonVolver.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import { etiquetaEstadoPeriodo } from '../utils/periodosEtiquetas';
import EntregableResumenPonderaciones from '../components/entregables/EntregableResumenPonderaciones.vue';
import EntregableConfirmacion from '../components/entregables/EntregableConfirmacion.vue';
import EntregableDetalle from '../components/entregables/EntregableDetalle.vue';
import EntregablePublicarConfirmacion from '../components/entregables/EntregablePublicarConfirmacion.vue';
import EntregableEliminarConfirmacion from '../components/entregables/EntregableEliminarConfirmacion.vue';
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
import { contratoPublicacion } from '../services/contratoPublicacion';
import {
  evaluarPublicacion,
  restriccionModificarEstructura,
} from '../utils/publicacionEntregables';
import {
  periodoAcademicoService,
  type ContextoPeriodoAcademico,
  ErrorContextoPeriodo,
} from '../services/periodoAcademicoService';
import { finalizacionCursoService } from '../services/finalizacionCursoService';
import type { CursoAsignado, PeriodoAcademicoApiDto } from '../types/EntregablesApi';
import type {
  CompetenciaCurso,
  DatosFormularioEntregable,
  EditarEntregablePayload,
  Entregable,
  PonderacionEntregable,
  ContextoPadreEntregable,
  TipoEntregable,
} from '../types/Entregable';
import { idsCompetencias, nombresCompetencias } from '../utils/competenciasEntregable';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const entregablesStore = useEntregablesStore();

type PestanaModulo = 'entregables' | 'competencias';
const pestanaActiva = ref<PestanaModulo>('entregables');

const nombreDocente = computed(() => {
  const u = authStore.usuario;
  if (!u) {
    return 'Prof. Docente Asignado';
  }
  const primerNombre = u.nombres ? u.nombres.split(' ')[0] : '';
  const apellido = u.apellidoPaterno || u.apellidoMaterno || '';
  const completo = [primerNombre, apellido].filter(Boolean).join(' ');
  return completo ? `Prof. ${completo}` : 'Prof. Docente Asignado';
});

const {
  entregables,
  resumen,
  cargando,
  mensajeError,
  errorResumen,
  avisoRegistro,
  listadoCompleto,
  avisoPublicacion,
} = storeToRefs(entregablesStore);
const asignacion = ref<CursoAsignado | null>(null);
const periodosAnio = ref<PeriodoAcademicoApiDto[]>([]);
const periodosOrdenados = computed(() => [...periodosAnio.value].sort((a, b) => a.orden - b.orden));
const periodoSeleccionadoId = ref<string>('');
const competencias = ref<CompetenciaCurso[]>([]);
const advertenciasCobertura = ref<string[]>([]);
const competenciasMap = computed(() => {
  const mapa: Record<string, string> = {};
  for (const c of competencias.value) {
    mapa[c.id] = c.nombre;
  }
  return mapa;
});

function entregablesDeCompetencia(competenciaId: string): Entregable[] {
  return entregables.value.filter(
    (e) =>
      idsCompetencias(e).includes(competenciaId) &&
      e.periodoAcademicoId === periodoId.value &&
      e.asignacionCursoId === cursoSeleccionado.value?.id,
  );
}
const contextoPeriodo = ref<ContextoPeriodoAcademico | null>(null);
const periodoId = computed(() => contextoPeriodo.value?.periodo.id ?? '');
const cargandoContexto = ref(true);
const { mensaje: errorContexto, manejarError, limpiarError } = useErrorApi();
const periodoSeleccionado = computed(() => contextoPeriodo.value?.periodo);
const cursoFinalizadoEnPeriodo = ref(false);
const puedeEditarPeriodo = computed(
  () =>
    contextoPeriodo.value?.puedeEditar === true &&
    !entregablesStore.contextoBloqueado &&
    !cursoFinalizadoEnPeriodo.value,
);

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
  if (!curso) {
    return null;
  }
  return {
    ...curso,
    periodoAcademicoId: periodoSeleccionado.value?.id ?? '',
    periodoNombre: periodoSeleccionado.value
      ? `Periodo ${periodoSeleccionado.value.orden}`
      : 'Sin periodo disponible',
  };
});

function abrirConsolidacionCompetencias(): void {
  const curso = cursoSeleccionado.value;
  const periodo = periodoSeleccionado.value;
  if (!curso || !periodo) {
    return;
  }
  void router.push({
    name: 'docente-entregables',
    query: {
      anioId: curso.anioEscolarId,
      periodoId: periodo.id,
      asignacionCursoId: curso.id,
      tab: 'competencias',
    },
  });
}

const estadoPeriodo = computed(
  () => entregablesStore.estadoPeriodoVigente ?? periodoSeleccionado.value?.estado ?? null,
);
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
/** Tipos de entregable del periodo: entregables raíz que ya agrupan a otros. */
const tiposEntregable = computed<TipoEntregable[]>(() =>
  jerarquia.value.raices
    .filter(
      ({ entregable, hijos }) => hijos.length > 0 || entregable.id === borrador.value?.tipoId,
    )
    .map(({ entregable }) => ({
      id: entregable.id,
      nombre: entregable.nombre,
      disponible: restriccionCrearSubentregable(entregable, contextoCreacion.value) === null,
      competenciaId: entregable.competenciaId ?? null,
      competenciaNombre: nombresCompetencias(entregable, competenciasMap.value),
    })),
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
    if (vistos.has(item.id)) {
      continue;
    }
    vistos.add(item.id);
    if (item.id === entregableSeleccionadoId.value) {
      return item.porcentajeEnPadre;
    }
    pendientes.push(...(item.subEntregables ?? []));
  }
  return null;
});

const competenciasAbiertas = ref<Record<string, boolean>>({});

function esCompetenciaAbierta(competenciaId: string): boolean {
  return competenciasAbiertas.value[competenciaId] !== false;
}

function toggleCompetencia(competenciaId: string): void {
  competenciasAbiertas.value[competenciaId] = !esCompetenciaAbierta(competenciaId);
}

const iconosEntregables = [FlaskConical, Microscope, BookOpen, FileText];
function obtenerIconoEntregable(index: number) {
  return iconosEntregables[index % iconosEntregables.length];
}

interface ItemEntregableCompetencia {
  entregable: Entregable;
  porcentajeEnCompetencia: number;
  etiqueta: string;
}

interface GrupoUnidadCompetencia {
  unidadId: string;
  unidadNombre: string;
  entregables: ItemEntregableCompetencia[];
}

function agruparEntregablesPorUnidad(entregablesComp: Entregable[]): GrupoUnidadCompetencia[] {
  const gruposMap = new Map<string, { unidadNombre: string; items: ItemEntregableCompetencia[] }>();

  for (const ent of entregablesComp) {
    const ruta = obtenerRutaEntregable(jerarquia.value, ent.id);
    let unidadId = 'general';
    let unidadNombre = 'Entregables generales';

    if (ruta.length > 1) {
      unidadId = ruta[0]!.id;
      unidadNombre = ruta[0]!.nombre;
    } else if (ent.entregablePadreId) {
      const padre = jerarquia.value.porId.get(ent.entregablePadreId)?.entregable;
      if (padre) {
        unidadId = padre.id;
        unidadNombre = padre.nombre;
      }
    } else {
      unidadId = 'general';
      unidadNombre = 'Entregables generales';
    }

    const totalEntregables = entregablesComp.length;
    const pct =
      totalEntregables > 0
        ? 100 % totalEntregables === 0
          ? Math.round(100 / totalEntregables)
          : Number((100 / totalEntregables).toFixed(2))
        : 0;

    let etiqueta = '';
    if (ent.descripcion && ent.descripcion.trim()) {
      const desc = ent.descripcion.trim();
      etiqueta = desc.length > 35 ? `${desc.slice(0, 32)}...` : desc;
    } else {
      etiqueta = ent.estado === 'HABILITADO' ? 'Habilitado' : 'Borrador';
    }

    if (!gruposMap.has(unidadId)) {
      gruposMap.set(unidadId, { unidadNombre, items: [] });
    }

    gruposMap.get(unidadId)!.items.push({
      entregable: ent,
      porcentajeEnCompetencia: pct,
      etiqueta,
    });
  }

  return Array.from(gruposMap.entries()).map(([unidadId, data]) => ({
    unidadId,
    unidadNombre: data.unidadNombre,
    entregables: data.items,
  }));
}
const contextoCreacion = computed(() => ({
  asignacionCursoId: cursoSeleccionado.value?.id ?? '',
  periodoAcademicoId: periodoId.value,
  estadoPeriodo: estadoPeriodo.value,
}));
const contextoPublicacion = computed(() => ({
  ...contextoCreacion.value,
  permiteEdicion: puedeEditarPeriodo.value,
  listadoCompleto: listadoCompleto.value,
}));
const elegibilidadSeleccionada = computed(() =>
  entregableSeleccionadoId.value
    ? evaluarPublicacion(
        entregables.value,
        entregableSeleccionadoId.value,
        contextoPublicacion.value,
      )
    : null,
);
const entregableAPublicar = computed(
  () => jerarquia.value.porId.get(publicacionId.value ?? '')?.entregable,
);
const elegibilidadConfirmacion = computed(() =>
  evaluarPublicacion(entregables.value, publicacionId.value ?? '', contextoPublicacion.value),
);
const rutaPublicacion = computed(() =>
  obtenerRutaEntregable(jerarquia.value, publicacionId.value ?? ''),
);
const contratoSeleccionado = computed(() =>
  elegibilidadSeleccionada.value?.esPadre ? contratoPublicacion.padres : contratoPublicacion.hojas,
);
const motivoContratoSeleccionado = computed(() =>
  elegibilidadSeleccionada.value?.esPadre
    ? contratoPublicacion.motivoPadres
    : contratoPublicacion.motivoHojas,
);

function puedePublicarEntregable(id: string): boolean {
  if (cargando.value) {
    return false;
  }
  const elegibilidad = evaluarPublicacion(entregables.value, id, contextoPublicacion.value);
  return (
    elegibilidad.elegible &&
    (elegibilidad.esPadre ? contratoPublicacion.padres : contratoPublicacion.hojas)
  );
}
function handlePublicar(entregable?: Entregable): void {
  const id = entregable?.id ?? entregableSeleccionadoId.value;
  if (!id || !puedePublicarEntregable(id)) {
    return;
  }
  retornoPublicacionId.value = entregableSeleccionadoId.value;
  publicacionId.value = id;
  entregableSeleccionadoId.value = null;
  entregablesStore.mensajeError = null;
}
function handleCancelarPublicacion(): void {
  if (cargando.value) {
    return;
  }
  entregableSeleccionadoId.value = retornoPublicacionId.value;
  retornoPublicacionId.value = null;
  publicacionId.value = null;
}
function handleNavegarPublicacion(entregable: Entregable): void {
  if (cargando.value) {
    return;
  }
  publicacionId.value = null;
  retornoPublicacionId.value = null;
  handleVerDetalle(entregable);
}
async function cargarAdvertenciasCobertura(
  asignacionCursoId: string,
  periodoAcademicoId: string,
): Promise<void> {
  try {
    const advertencias = await entregablesService.obtenerAdvertenciasCoberturaMinima(
      asignacionCursoId,
      periodoAcademicoId,
    );
    advertenciasCobertura.value = advertencias.advertencias.map((item) => item.mensaje);
  } catch {
    advertenciasCobertura.value = [];
  }
}

async function handleConfirmarPublicacion(): Promise<void> {
  const actual = entregableAPublicar.value;
  if (!actual || cargando.value || !elegibilidadConfirmacion.value.elegible) {
    return;
  }
  const confirmado = await entregablesStore.publicar(actual.id);
  if (
    confirmado &&
    publicacionId.value === actual.id &&
    cursoSeleccionado.value?.id === actual.asignacionCursoId &&
    periodoId.value === actual.periodoAcademicoId
  ) {
    publicacionId.value = null;
    retornoPublicacionId.value = null;
    entregableSeleccionadoId.value = actual.id;
    delete edicionesPendientes.value[actual.id];
    await cargarAdvertenciasCobertura(actual.asignacionCursoId, actual.periodoAcademicoId);
  }
}
const puedeAgregarHijo = computed(
  () =>
    !cargando.value &&
    puedeEditarPeriodo.value &&
    (!entregableSeleccionadoId.value ||
      restriccionModificarEstructura(entregables.value, entregableSeleccionadoId.value) === null) &&
    restriccionCrearSubentregable(nodoSeleccionado.value?.entregable, contextoCreacion.value) ===
      null,
);

function handleAgregarSubentregable(): void {
  const padre = nodoSeleccionado.value;
  if (!padre || !puedeAgregarHijo.value) {
    return;
  }
  padreCreacion.value = {
    id: padre.entregable.id,
    nombre: padre.entregable.nombre,
    nivelHijo: padre.nivel + 1,
    competenciaId: padre.entregable.competenciaId ?? null,
    competenciaNombre: nombresCompetencias(padre.entregable, competenciasMap.value),
  };
  entregablesStore.mensajeError = null;
  borrador.value = null;
  entregableSeleccionadoId.value = null;
  pasoRegistro.value = 'formulario';
}
const entregableEnEdicion = computed(() =>
  edicionId.value && restriccionModificarEstructura(entregables.value, edicionId.value) === null
    ? jerarquia.value.porId.get(edicionId.value)?.entregable
    : undefined,
);
const padreEdicion = computed<ContextoPadreEntregable | null>(() => {
  if (!entregableEnEdicion.value?.entregablePadreId) {
    return null;
  }
  const nodoPadre = jerarquia.value.porId.get(entregableEnEdicion.value.entregablePadreId);
  if (!nodoPadre) {
    return null;
  }
  return {
    id: nodoPadre.entregable.id,
    nombre: nodoPadre.entregable.nombre,
    nivelHijo: nodoPadre.nivel + 1,
    competenciaId: nodoPadre.entregable.competenciaId ?? null,
    competenciaNombre: nombresCompetencias(nodoPadre.entregable, competenciasMap.value),
  };
});
const hijosTienenCompetencia = computed<boolean>(() => {
  if (!edicionId.value) {
    return false;
  }
  const nodo = jerarquia.value.porId.get(edicionId.value);
  if (!nodo || nodo.hijos.length === 0) {
    return false;
  }
  return nodo.hijos.some((h) => Boolean(h.entregable.competenciaId));
});
const rutaEdicion = computed(() => obtenerRutaEntregable(jerarquia.value, edicionId.value ?? ''));
const esHojaEdicion = computed(() => {
  if (!edicionId.value) {
    return true;
  }
  const nodo = jerarquia.value.porId.get(edicionId.value);
  return (nodo?.hijos.length ?? 0) === 0;
});
function puedeModificarNodo(entregable: Entregable | null | undefined): boolean {
  return (
    puedeEditarPeriodo.value &&
    !cargando.value &&
    entregable?.estado === 'BORRADOR' &&
    restriccionModificarEstructura(entregables.value, entregable.id) === null
  );
}
const puedeEditarNodo = computed(() => puedeModificarNodo(entregableSeleccionado.value));
function puedeModificarHijo(hijo: Entregable): boolean {
  const actual = jerarquia.value.porId.get(hijo.id)?.entregable;
  return actual?.entregablePadreId === entregableSeleccionadoId.value && puedeModificarNodo(actual);
}
function handleEditarHijo(hijo: Entregable): void {
  if (!puedeModificarHijo(hijo)) {
    return;
  }
  const padreId = entregableSeleccionadoId.value;
  handleEditar(hijo);
  if (edicionId.value === hijo.id) {
    retornoEdicionId.value = padreId;
  }
}
function handleEliminarHijo(hijo: Entregable): void {
  if (!puedeModificarHijo(hijo)) {
    return;
  }
  const padreId = entregableSeleccionadoId.value;
  handleEliminar(hijo);
  if (eliminacionId.value === hijo.id) {
    retornoEliminacionId.value = padreId;
  }
}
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
  if (cargando.value || !puedeEditarPeriodo.value || actual?.estado !== 'BORRADOR') {
    return;
  }
  if (restriccionModificarEstructura(entregables.value, actual.id)) {
    return;
  }
  retornoEliminacionId.value = entregableSeleccionadoId.value === actual.id ? actual.id : null;
  entregablesStore.mensajeError = null;
  entregableSeleccionadoId.value = null;
  eliminacionId.value = actual.id;
}

function handleCancelarEliminacion(): void {
  if (cargando.value) {
    return;
  }
  if (retornoEliminacionId.value) {
    entregableSeleccionadoId.value = retornoEliminacionId.value;
  }
  retornoEliminacionId.value = null;
  eliminacionId.value = null;
  entregablesStore.mensajeError = null;
}

async function handleConfirmarEliminacion(): Promise<void> {
  const actual = entregableAEliminar.value;
  if (!actual || actual.estado !== 'BORRADOR' || cargando.value || !puedeEditarPeriodo.value) {
    return;
  }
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

function handleEditar(entregable: Entregable): void {
  const actual = jerarquia.value.porId.get(entregable.id)?.entregable;
  if (cargando.value || !puedeEditarPeriodo.value || actual?.estado !== 'BORRADOR') {
    return;
  }
  if (restriccionModificarEstructura(entregables.value, actual.id)) {
    return;
  }
  retornoEdicionId.value = entregableSeleccionadoId.value === actual.id ? actual.id : null;
  entregablesStore.mensajeError = null;
  entregableSeleccionadoId.value = null;
  edicionId.value = actual.id;
}

function handleCancelarEdicion(datos?: DatosFormularioEntregable): void {
  if (cargando.value) {
    return;
  }
  if (edicionId.value && datos) {
    edicionesPendientes.value[edicionId.value] = { ...datos };
  }
  if (retornoEdicionId.value) {
    entregableSeleccionadoId.value = retornoEdicionId.value;
  }
  retornoEdicionId.value = null;
  edicionId.value = null;
  entregablesStore.mensajeError = null;
}

async function handleGuardarEdicion(datos: EditarEntregablePayload): Promise<void> {
  const actual = entregableEnEdicion.value;
  if (!actual || actual.estado !== 'BORRADOR' || cargando.value || !puedeEditarPeriodo.value) {
    return;
  }
  const guardado = await entregablesStore.editar(actual.id, datos);
  if (
    guardado &&
    edicionId.value === actual.id &&
    cursoSeleccionado.value?.id === actual.asignacionCursoId &&
    periodoId.value === actual.periodoAcademicoId
  ) {
    delete edicionesPendientes.value[actual.id];
    edicionId.value = null;
    if (retornoEdicionId.value) {
      entregableSeleccionadoId.value = retornoEdicionId.value;
    }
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
    competencias.value = [];
    periodosAnio.value = [];
    periodoSeleccionadoId.value = '';
    contextoPeriodo.value = null;
    cargandoContexto.value = true;
    limpiarError();
    try {
      const cursos = await entregablesService.listarCursos();
      if (!vigente) {
        return;
      }
      const curso = cursos.find((c) => c.id === String(id ?? ''));
      if (!curso) {
        return;
      }
      asignacion.value = curso;
      try {
        competencias.value = await entregablesService.listarCompetencias(curso.id);
      } catch {
        competencias.value = [];
      }
      try {
        periodosAnio.value = await periodoAcademicoService.listarPeriodos(curso.anioEscolarId);
      } catch {
        periodosAnio.value = [];
      }
      if (!vigente) {
        return;
      }

      const queryPeriodoId =
        typeof route.query.periodoId === 'string' ? route.query.periodoId : null;
      const periodoValido = periodosAnio.value.some((p) => p.id === queryPeriodoId);
      // Al entrar desde Mis cursos se muestra el periodo actualmente activo. Si no
      // existe un periodo abierto, conservamos un fallback determinista por orden.
      const periodoActivo = periodosAnio.value.find((p) => p.estado === 'ABIERTO');
      const ultimoCerrado = [...periodosAnio.value]
        .filter((p) => p.estado === 'CERRADO')
        .sort((a, b) => b.orden - a.orden)[0];
      const primerPeriodo = [...periodosAnio.value].sort((a, b) => a.orden - b.orden)[0];
      const periodoIdInicial =
        periodoValido && queryPeriodoId
          ? queryPeriodoId
          : (periodoActivo?.id ?? ultimoCerrado?.id ?? primerPeriodo?.id ?? '');

      periodoSeleccionadoId.value = periodoIdInicial;

      const contexto = await periodoAcademicoService.obtenerContexto(
        curso.anioEscolarId,
        curso.estadoAnioEscolar ?? '',
        periodoIdInicial || undefined,
      );
      if (!vigente) {
        return;
      }
      let finalizado = false;
      try {
        const estadoAsignacion = await finalizacionCursoService.consultarEstado(
          curso.id,
          contexto.periodo.id,
        );
        finalizado = estadoAsignacion.estado === 'FINALIZADO';
      } catch {
        finalizado = false;
      }
      if (!vigente) {
        return;
      }
      cursoFinalizadoEnPeriodo.value = finalizado;
      contextoPeriodo.value = contexto;
      if (!finalizado && contexto.puedeEditar) {
        await cargarAdvertenciasCobertura(curso.id, contexto.periodo.id);
      } else {
        advertenciasCobertura.value = [];
      }
    } catch (error) {
      if (vigente) {
        if (error instanceof ErrorContextoPeriodo) {
          errorContexto.value = error.message;
        } else {
          manejarError(error);
        }
      }
    } finally {
      if (vigente) {
        cargandoContexto.value = false;
      }
    }
  },
  { immediate: true },
);

async function handleSeleccionarPeriodo(idPeriodo: string): Promise<void> {
  if (cargando.value || periodoSeleccionadoId.value === idPeriodo) {
    return;
  }
  const curso = asignacion.value;
  if (!curso) {
    return;
  }

  cerrarModales();
  periodoSeleccionadoId.value = idPeriodo;
  cargandoContexto.value = true;
  limpiarError();

  try {
    const contexto = await periodoAcademicoService.obtenerContexto(
      curso.anioEscolarId,
      curso.estadoAnioEscolar ?? '',
      idPeriodo,
    );
    let finalizado = false;
    try {
      const estadoAsignacion = await finalizacionCursoService.consultarEstado(
        curso.id,
        contexto.periodo.id,
      );
      finalizado = estadoAsignacion.estado === 'FINALIZADO';
    } catch {
      finalizado = false;
    }
    cursoFinalizadoEnPeriodo.value = finalizado;
    contextoPeriodo.value = contexto;
    if (!finalizado && contexto.puedeEditar) {
      await cargarAdvertenciasCobertura(curso.id, contexto.periodo.id);
    } else {
      advertenciasCobertura.value = [];
    }
  } catch (error) {
    if (error instanceof ErrorContextoPeriodo) {
      errorContexto.value = error.message;
    } else {
      manejarError(error);
    }
  } finally {
    cargandoContexto.value = false;
  }
}

function handleAbrirPonderaciones(): void {
  if (cargando.value || !puedeEditarPeriodo.value || entregablesRaiz.value.length === 0) {
    return;
  }
  entregablesStore.mensajeError = null;
  ponderacionesAbiertas.value = true;
}

async function handleGuardarPonderaciones(ponderaciones: PonderacionEntregable[]): Promise<void> {
  const curso = cursoSeleccionado.value;
  if (!curso || !puedeEditarPeriodo.value || cargando.value) {
    return;
  }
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
  ) {
    ponderacionesAbiertas.value = false;
  }
}

watch(
  [asignacion, periodoSeleccionado, cursoFinalizadoEnPeriodo],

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
  if (cargando.value || !puedeEditarPeriodo.value) {
    return;
  }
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
  if (cargando.value) {
    return;
  }
  if (padreCreacion.value) {
    entregableSeleccionadoId.value = padreCreacion.value.id;
  }
  pasoRegistro.value = 'cerrado';
  borrador.value = null;
  padreCreacion.value = null;
}

/**
 * Crea el tipo de entregable antes que el entregable que lo estrena. El tipo creado queda elegido en
 * el borrador: si el segundo registro falla, al reintentar no se vuelve a crear.
 */
async function registrarTipoNuevo(tipo: { nombre: string; peso: number }): Promise<boolean> {
  const curso = cursoSeleccionado.value;
  if (!curso || !borrador.value) {
    return false;
  }
  const creado = await entregablesStore.registrar({
    asignacionCursoId: curso.id,
    periodoAcademicoId: curso.periodoAcademicoId,
    entregablePadreId: null,
    nombre: tipo.nombre,
    descripcion: `Tipo de entregable: ${tipo.nombre}`,
    fechaLimite: null,
    peso: tipo.peso,
    competenciaId: null,
  });
  if (!creado || !entregablesStore.ultimoCreadoId || !borrador.value) {
    return false;
  }
  borrador.value = {
    ...borrador.value,
    tipoNuevo: undefined,
    tipoId: entregablesStore.ultimoCreadoId,
  };
  return true;
}

async function handleConfirmarGuardar(): Promise<void> {
  const curso = cursoSeleccionado.value;
  if (!curso || !borrador.value || cargando.value || !puedeEditarPeriodo.value) {
    return;
  }
  if (borrador.value.tipoNuevo && !(await registrarTipoNuevo(borrador.value.tipoNuevo))) {
    return;
  }
  const datos = borrador.value;

  const padreId = padreCreacion.value?.id ?? datos.tipoId ?? null;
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
    competenciaId: datos.competenciaId || null,
    ...(datos.competenciasIds ? { competenciasIds: datos.competenciasIds } : {}),
  });

  if (
    guardado &&
    cursoSeleccionado.value?.id === curso.id &&
    periodoId.value === curso.periodoAcademicoId
  ) {
    const desdeDetalle = padreCreacion.value !== null;
    pasoRegistro.value = 'cerrado';
    borrador.value = null;
    padreCreacion.value = null;
    if (padreId) {
      busquedaEntregables.value = '';
      revelarId.value = entregablesStore.ultimoCreadoId;
      entregableSeleccionadoId.value =
        desdeDetalle && !entregablesStore.avisoRegistro ? padreId : null;
    }
  }
}
</script>

<template>
  <BaseLoader
    v-if="cargandoContexto"
    texto="Cargando curso y periodos..."
    tamano="pagina"
  />
  <section v-else-if="errorContexto" class="academico-pagina">
    <BaseAlerta tipo="error">{{ errorContexto }}</BaseAlerta>
    <BotonVolver
      :destino="{ name: 'docente-cursos-entregables' }"
      texto="Volver a mis cursos"
    />
  </section>
  <section v-else-if="cursoSeleccionado" class="registro-entregables academico-pagina">
    <div class="academico-fila-superior">
      <BotonVolver
        :destino="{ name: 'docente-cursos-entregables' }"
        texto="Volver a mis cursos"
      />

      <nav
        v-if="periodosOrdenados.length > 0"
        class="selector-bimestres"
        aria-label="Seleccionar bimestre"
      >
        <div class="selector-bimestres__contenedor" role="tablist">
          <button
            v-for="periodo in periodosOrdenados"
            :key="periodo.id"
            type="button"
            role="tab"
            :aria-selected="periodo.id === periodoSeleccionado?.id"
            :class="[
              'selector-bimestres__tab',
              { 'selector-bimestres__tab--activo': periodo.id === periodoSeleccionado?.id },
            ]"
            :disabled="cargando"
            @click="handleSeleccionarPeriodo(periodo.id)"
          >
            <span class="selector-bimestres__titulo">Bimestre</span>
            <span class="selector-bimestres__orden">{{ periodo.orden }}</span>
            <span
              class="selector-bimestres__estado"
              :class="`selector-bimestres__estado--${periodo.estado.toLowerCase()}`"
            >
              {{ etiquetaEstadoPeriodo(periodo.estado) }}
            </span>
          </button>
        </div>
      </nav>
    </div>

    <!-- Banner del curso según Figma -->
    <header class="academico-panel curso-banner-card" aria-label="Información del curso">
      <h1 class="curso-banner-card__titulo">
        {{ cursoSeleccionado.nombre }} — {{ cursoSeleccionado.grado }}
        {{ cursoSeleccionado.seccion }}
      </h1>
      <div class="curso-banner-card__detalles">
        <span
          >Docente a cargo: <strong>{{ nombreDocente }}</strong></span
        >
        <span v-if="cursoSeleccionado.areaCurricular" class="curso-banner-card__meta">
          Área curricular: <strong>{{ cursoSeleccionado.areaCurricular }}</strong>
        </span>
        <span
          v-if="cursoSeleccionado.estudiantesMatriculados !== undefined"
          class="curso-banner-card__meta"
        >
          <Users :size="16" aria-hidden="true" />
          <strong>{{ cursoSeleccionado.estudiantesMatriculados }}</strong> estudiantes matriculados
        </span>
        <span
          v-if="cursoFinalizadoEnPeriodo"
          class="curso-banner-card__badge-finalizado"
          role="status"
        >
          Curso finalizado en este periodo
        </span>
        <!-- Oculto visualmente a petición del usuario, preservado para accesibilidad y pruebas -->
        <span id="periodo-entregables" class="sr-only" role="status">
          Periodo académico: <strong>{{ cursoSeleccionado.periodoNombre }}</strong> ·
          {{
            cursoFinalizadoEnPeriodo
              ? 'Finalizado'
              : estadoPeriodo === 'ABIERTO'
                ? 'Abierto'
                : estadoPeriodo === 'POR_ABRIR'
                  ? 'Por abrir'
                  : 'Cerrado'
          }}
        </span>
      </div>
    </header>

    <!-- Pestañas Entregables | Competencias -->
    <nav class="pestanas-modulo" role="tablist" aria-label="Secciones del módulo">
      <button
        type="button"
        role="tab"
        :aria-selected="pestanaActiva === 'entregables'"
        :class="[
          'pestanas-modulo__tab',
          { 'pestanas-modulo__tab--activa': pestanaActiva === 'entregables' },
        ]"
        @click="pestanaActiva = 'entregables'"
      >
        <Briefcase :size="18" aria-hidden="true" />
        <span>Entregables ({{ entregablesRaiz.length }})</span>
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="pestanaActiva === 'competencias'"
        :class="[
          'pestanas-modulo__tab',
          { 'pestanas-modulo__tab--activa': pestanaActiva === 'competencias' },
        ]"
        @click="pestanaActiva = 'competencias'"
      >
        <ChartColumn :size="18" aria-hidden="true" />
        <span>Competencias ({{ competencias.length }})</span>
      </button>
    </nav>

    <!-- Pestaña Entregables -->
    <template v-if="pestanaActiva === 'entregables'">
      <BaseAlerta v-if="cursoFinalizadoEnPeriodo" tipo="advertencia">
        Este curso ha sido finalizado para este periodo académico. El registro se encuentra en modo
        de solo lectura y no admite modificaciones en entregables ni ponderaciones.
      </BaseAlerta>
      <BaseAlerta v-else-if="!puedeEditarPeriodo" tipo="advertencia">
        {{ contextoPeriodo?.aviso }}
        Estado del periodo:
        {{
          estadoPeriodo === 'CERRADO'
            ? 'Cerrado'
            : estadoPeriodo === 'POR_ABRIR'
              ? 'Por abrir'
              : 'No disponible'
        }}. La creación de entregables y la modificación de ponderaciones están bloqueadas.
      </BaseAlerta>
      <BaseAlerta v-if="errorResumen" tipo="error"
        >No se pudo consultar el resumen: {{ errorResumen }}</BaseAlerta
      >
      <template v-if="puedeEditarPeriodo && !cursoFinalizadoEnPeriodo">
        <BaseAlerta
          v-for="advertencia in advertenciasCobertura"
          :key="advertencia"
          tipo="advertencia"
        >
          {{ advertencia }} Puedes crear el entregable y registrar notas; esta advertencia es
          preventiva.
        </BaseAlerta>
      </template>
      <EntregableResumenPonderaciones v-if="resumen" :resumen="resumen">
        <template #acciones>
          <div class="acciones-distribucion">
            <BaseBoton
              v-if="entregablesRaiz.length"
              :icono="Scale"
              :deshabilitado="cargando || !puedeEditarPeriodo"
              title="Modificar ponderación"
              @click="handleAbrirPonderaciones"
            >
              Modificar ponderación
            </BaseBoton>
          </div>
        </template>
      </EntregableResumenPonderaciones>
      <section v-else class="academico-panel academico-barra" aria-label="Administrar entregables">
        <div class="academico-barra__texto">
          <h2>Entregables del periodo</h2>
        </div>
        <div class="acciones-listado academico-acciones">
          <BaseBoton
            :icono="Plus"
            :deshabilitado="cargando || !puedeEditarPeriodo"
            @click="handleMostrarFormulario"
          >
            Crear entregable
          </BaseBoton>
        </div>
      </section>
      <div v-if="entregablesRaiz.length" class="barra-busqueda-acciones">
        <div class="campo-busqueda-wrapper">
          <BaseInput
            id="buscar-entregable"
            v-model="busquedaEntregables"
            tipo="search"
            etiqueta="Buscar entregable"
            placeholder="Buscar por nombre o descripción..."
          />
        </div>
        <BaseBoton
          :icono="Plus"
          :deshabilitado="cargando || !puedeEditarPeriodo"
          class="btn-crear-entregable"
          @click="handleMostrarFormulario"
        >
          Crear entregable
        </BaseBoton>
      </div>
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
      <BaseAlerta v-if="avisoPublicacion" tipo="advertencia">
        {{ avisoPublicacion }}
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
      <BaseLoader
        v-if="cargando && !entregables.length"
        texto="Cargando entregables..."
        tamano="seccion"
      />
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
        texto-accion="Crear entregable"
        :accion-deshabilitada="cargando || !puedeEditarPeriodo"
        @accion="handleMostrarFormulario"
      />
      <EntregableArbol
        v-else
        :jerarquia="jerarquia"
        :busqueda="busquedaEntregables"
        :revelar-id="revelarId"
        :editable="puedeEditarPeriodo"
        :puede-publicar="puedePublicarEntregable"
        :competencias-map="competenciasMap"
        @ver-detalle="handleVerDetalle"
        @editar="handleEditar"
        @eliminar="handleEliminar"
        @publicar="handlePublicar"
        @limpiar-busqueda="busquedaEntregables = ''"
      />
    </template>

    <!-- Pestaña Competencias -->
    <section
      v-else-if="pestanaActiva === 'competencias'"
      class="seccion-competencias"
      aria-label="Competencias del curso"
    >
      <div class="academico-panel academico-barra">
        <div class="academico-barra__texto">
          <h2>Competencias y entregables asociados</h2>
          <p class="academico-ayuda">
            Cobertura curricular para el <strong>{{ cursoSeleccionado?.periodoNombre }}</strong> en
            {{ cursoSeleccionado?.areaCurricular || 'el área formativa' }}. Cada entregable hoja
            evaluado contribuye a la consolidación de la competencia.
          </p>
        </div>
        <BaseBoton :icono="ChartColumn" variante="secundario" @click="abrirConsolidacionCompetencias">
          Abrir consolidación
        </BaseBoton>
      </div>

      <div v-if="!competencias.length" class="academico-panel">
        <BaseEstadoVacio
          mensaje="Sin competencias asociadas"
          descripcion="No se encontraron competencias registradas para el área curricular de este curso."
        />
      </div>

      <div v-else class="lista-competencias">
        <article v-for="(comp, index) in competencias" :key="comp.id" class="tarjeta-competencia">
          <header
            class="tarjeta-competencia__cabecera"
            :aria-expanded="esCompetenciaAbierta(comp.id)"
            role="button"
            tabindex="0"
            @click="toggleCompetencia(comp.id)"
            @keydown.enter.space.prevent="toggleCompetencia(comp.id)"
          >
            <div class="tarjeta-competencia__cabecera-izq">
              <div class="tarjeta-competencia__insignia">C{{ index + 1 }}</div>
              <div class="tarjeta-competencia__info">
                <h3 class="tarjeta-competencia__titulo">
                  Competencia {{ index + 1 }}: {{ comp.nombre }}
                </h3>
                <p class="tarjeta-competencia__subtitulo">
                  {{ entregablesDeCompetencia(comp.id).length }}
                  {{
                    entregablesDeCompetencia(comp.id).length === 1
                      ? 'entregable asociado'
                      : 'entregables asociados'
                  }}
                </p>
              </div>
            </div>

            <button
              type="button"
              class="tarjeta-competencia__toggle"
              :aria-label="
                esCompetenciaAbierta(comp.id) ? 'Colapsar competencia' : 'Expandir competencia'
              "
              @click.stop="toggleCompetencia(comp.id)"
            >
              <component
                :is="esCompetenciaAbierta(comp.id) ? ChevronUp : ChevronDown"
                :size="18"
                aria-hidden="true"
              />
            </button>
          </header>

          <div v-show="esCompetenciaAbierta(comp.id)" class="tarjeta-competencia__contenido">
            <div
              v-if="!entregablesDeCompetencia(comp.id).length"
              class="tarjeta-competencia__vacio"
            >
              <p class="tarjeta-competencia__sin-entregables">
                No hay entregables asociados a esta competencia en el
                {{ cursoSeleccionado?.periodoNombre ?? 'periodo seleccionado' }}. Al registrar o
                editar un entregable hoja, selecciona esta competencia para vincular su
                calificación.
              </p>
            </div>

            <div v-else class="tarjeta-competencia__grupos">
              <div
                v-for="grupo in agruparEntregablesPorUnidad(entregablesDeCompetencia(comp.id))"
                :key="grupo.unidadId"
                class="tarjeta-competencia__grupo"
              >
                <div class="tarjeta-competencia__grupo-cabecera">
                  <Folder :size="18" class="tarjeta-competencia__grupo-icono" aria-hidden="true" />
                  <span class="tarjeta-competencia__grupo-titulo">{{ grupo.unidadNombre }}</span>
                  <span class="tarjeta-competencia__grupo-contador">
                    ({{ grupo.entregables.length }}
                    {{ grupo.entregables.length === 1 ? 'evidencia' : 'evidencias' }})
                  </span>
                </div>

                <div class="tarjeta-competencia__grupo-lista">
                  <div
                    v-for="(item, itemIndex) in grupo.entregables"
                    :key="item.entregable.id"
                    class="tarjeta-competencia__fila-entregable"
                  >
                    <div class="tarjeta-competencia__fila-izq">
                      <div class="tarjeta-competencia__icono-box">
                        <component
                          :is="obtenerIconoEntregable(itemIndex)"
                          :size="18"
                          aria-hidden="true"
                        />
                      </div>

                      <div class="tarjeta-competencia__fila-detalles">
                        <div class="tarjeta-competencia__fila-titulo-row">
                          <span class="tarjeta-competencia__fila-nombre">
                            {{ item.entregable.nombre }}
                          </span>
                          <span v-if="item.etiqueta" class="tarjeta-competencia__fila-badge">
                            {{ item.etiqueta }}
                          </span>
                        </div>
                        <div class="tarjeta-competencia__fila-peso-row">
                          <span class="tarjeta-competencia__fila-peso-label">
                            Peso dentro de C{{ index + 1 }}:
                          </span>
                          <span class="tarjeta-competencia__fila-peso-valor">
                            {{ item.porcentajeEnCompetencia }}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div class="tarjeta-competencia__fila-der">
                      <button
                        type="button"
                        class="tarjeta-competencia__btn-detalle"
                        @click="handleVerDetalle(item.entregable)"
                      >
                        <Eye :size="16" aria-hidden="true" />
                        <span>Ver detalle</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>
    </section>
    <EntregableFormulario
      v-if="pasoRegistro === 'formulario' && cursoSeleccionado && puedeEditarPeriodo"
      :valores-iniciales="borrador"
      :padre="padreCreacion"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :competencias="competencias"
      :tipos="tiposEntregable"
      :es-hoja="true"
      @continuar="handleContinuar"
      @cancelar="handleCancelar"
    />

    <EntregableConfirmacion
      v-if="pasoRegistro === 'confirmacion' && cursoSeleccionado && borrador && puedeEditarPeriodo"
      :datos="borrador"
      :padre="padreCreacion"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      :competencia-nombre="nombresCompetencias(borrador, competenciasMap)"
      :tipo-nombre="tiposEntregable.find(({ id }) => id === borrador?.tipoId)?.nombre ?? null"
      @confirmar="handleConfirmarGuardar"
      @volver-editar="handleVolverEditar"
      @cancelar="handleCancelar"
    />

    <EntregableFormulario
      v-if="entregableEnEdicion && cursoSeleccionado && puedeEditarPeriodo"
      :key="entregableEnEdicion.id"
      modo="editar"
      :ruta="rutaEdicion"
      :valores-iniciales="valoresEdicion"
      :padre="padreEdicion"
      :hijos-tienen-competencia="hijosTienenCompetencia"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="cursoSeleccionado.seccion"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      :competencias="competencias"
      :es-hoja="esHojaEdicion"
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
      v-if="entregableAEliminar && cursoSeleccionado && puedeEditarPeriodo"
      :entregable="entregableAEliminar"
      :ruta="rutaEliminacion"
      :curso-nombre="`${cursoSeleccionado.nombre} · ${cursoSeleccionado.seccion}`"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @confirmar="handleConfirmarEliminacion"
      @cancelar="handleCancelarEliminacion"
    />

    <EntregableDetalle
      v-if="entregableSeleccionado"
      :entregable="entregableSeleccionado"
      :ruta="rutaSeleccionada"
      :hijos="nodoSeleccionado?.hijos.map((nodo) => nodo.entregable) ?? []"
      :puede-agregar-hijo="puedeAgregarHijo"
      :puede-editar="puedeEditarNodo"
      :puede-eliminar="puedeEditarNodo"
      :puede-modificar-hijo="puedeModificarHijo"
      :porcentaje-en-padre="participacionEnPadre"
      :publicacion="elegibilidadSeleccionada"
      :publicacion-compatible="contratoSeleccionado && !cargando"
      :motivo-publicacion="motivoContratoSeleccionado"
      :seccion-nombre="`${cursoSeleccionado.grado} ${cursoSeleccionado.seccion}`"
      :estado-periodo="estadoPeriodo"
      :curso-nombre="cursoSeleccionado.nombre"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :competencia-nombre="nombresCompetencias(entregableSeleccionado, competenciasMap)"
      @cerrar="handleCerrarDetalle"
      @navegar="handleVerDetalle"
      @agregar-subentregable="handleAgregarSubentregable"
      @editar="entregableSeleccionado && handleEditar(entregableSeleccionado)"
      @eliminar="entregableSeleccionado && handleEliminar(entregableSeleccionado)"
      @editar-hijo="handleEditarHijo"
      @eliminar-hijo="handleEliminarHijo"
      @publicar="handlePublicar"
    />
    <EntregablePublicarConfirmacion
      v-if="entregableAPublicar"
      :entregable="entregableAPublicar"
      :ruta="rutaPublicacion"
      :curso-nombre="cursoSeleccionado.nombre"
      :seccion-nombre="`${cursoSeleccionado.grado} ${cursoSeleccionado.seccion}`"
      :periodo-nombre="cursoSeleccionado.periodoNombre"
      :competencia-nombre="nombresCompetencias(entregableAPublicar, competenciasMap)"
      :elegibilidad="elegibilidadConfirmacion"
      :compatible="
        elegibilidadConfirmacion.esPadre ? contratoPublicacion.padres : contratoPublicacion.hojas
      "
      :motivo-contrato="
        elegibilidadConfirmacion.esPadre
          ? contratoPublicacion.motivoPadres
          : contratoPublicacion.motivoHojas
      "
      :guardando="cargando"
      :mensaje-error="mensajeError"
      @cancelar="handleCancelarPublicacion"
      @confirmar="handleConfirmarPublicacion"
      @navegar="handleNavegarPublicacion"
    />
  </section>
  <section v-else class="academico-pagina">
    <PageHeader titulo="Curso no encontrado" />
    <BaseEstadoVacio
      class="academico-panel"
      :icono="BookOpen"
      mensaje="No existe una asignación con el identificador solicitado."
    />
    <BotonVolver
      :destino="{ name: 'docente-cursos-entregables' }"
      texto="Volver a mis cursos"
    />
  </section>
</template>

<style src="../styles/academico.css"></style>
<style scoped>
.selector-bimestres {
  display: flex;
  margin: 0;
}
.selector-bimestres__contenedor {
  display: inline-flex;
  align-items: center;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: 4px;
  gap: 4px;
  box-shadow: var(--sombra-sm);
}
.selector-bimestres__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 82px;
  min-height: 56px;
  padding: 2px 12px;
  border-radius: var(--radio-sm);
  border: none;
  background: transparent;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
}
.selector-bimestres__tab:hover:not(:disabled):not(.selector-bimestres__tab--activo) {
  background-color: var(--color-fondo);
}
.selector-bimestres__tab:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.selector-bimestres__tab--activo {
  background-color: var(--color-primario);
  box-shadow: var(--sombra-sm);
}
.selector-bimestres__titulo {
  font-size: var(--fuente-pequeno);
  font-weight: 500;
  line-height: 1.1;
  color: var(--color-icono-utilitario);
}
.selector-bimestres__orden {
  font-size: var(--fuente-secundario);
  font-weight: 700;
  line-height: 1.2;
  color: var(--color-icono-utilitario);
}
.selector-bimestres__estado {
  margin-top: 2px;
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  line-height: 1.1;
  color: var(--color-texto-secundario);
}
.selector-bimestres__estado--abierto { color: var(--color-exito); }
.selector-bimestres__estado--cerrado { color: var(--color-texto-secundario); }
.selector-bimestres__estado--por_abrir { color: var(--color-advertencia-texto); }
.selector-bimestres__tab--activo .selector-bimestres__titulo,
.selector-bimestres__tab--activo .selector-bimestres__orden {
  color: var(--color-superficie);
}
.selector-bimestres__tab--activo .selector-bimestres__estado { color: var(--color-primario-15); }
.curso-contexto {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(240px, 320px);
  align-items: center;
  gap: var(--espaciado-2xl);
}
.curso-contexto__datos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-md) var(--espaciado-2xl);
  color: var(--color-texto-secundario);
  font-size: var(--fuente-secundario);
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
.academico-fila-superior {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-md);
  margin-bottom: var(--espacio-lg);
}

.curso-banner-card {
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: 24px 28px;
  box-shadow: var(--sombra-sm);
  margin-bottom: 24px;
}

.curso-banner-card__titulo {
  font-size: var(--fuente-titulo-2);
  font-weight: 700;
  line-height: 1.25;
  color: var(--color-texto);
  margin: 0 0 10px 0;
}

.curso-banner-card__detalles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
  font-size: var(--fuente-secundario);
  color: var(--color-icono-utilitario);
}

.curso-banner-card__detalles strong {
  font-weight: 600;
  color: var(--color-texto);
}

.curso-banner-card__meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.curso-banner-card__badge-finalizado {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: var(--radio-pill);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  background-color: var(--color-superficie-neutra);
  color: var(--color-icono-utilitario);
  border: 1px solid var(--color-borde-campo);
}

.curso-banner-card__periodo {
  margin-left: auto;
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
}

.pestanas-modulo {
  display: flex;
  align-items: center;
  gap: 28px;
  border-bottom: 1px solid var(--color-borde);
  margin-bottom: 24px;
}

.pestanas-modulo__tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 4px;
  background: transparent;
  border: none;
  font-size: var(--fuente-cuerpo);
  font-weight: 500;
  color: var(--color-texto-secundario);
  cursor: pointer;
  position: relative;
  transition: color 0.15s ease-in-out;
}

.pestanas-modulo__tab:hover {
  color: var(--color-primario);
}

.pestanas-modulo__tab--activa {
  color: var(--color-primario);
  font-weight: 600;
}

.pestanas-modulo__tab--activa::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 3px;
  background-color: var(--color-primario);
  border-radius: 2px 2px 0 0;
}

.seccion-competencias {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.lista-competencias {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.tarjeta-competencia {
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  overflow: hidden;
  transition: border-color 0.15s ease-in-out;
}

.tarjeta-competencia__cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  cursor: pointer;
  user-select: none;
  background-color: var(--color-superficie);
  transition: background-color 0.15s ease-in-out;
}

.tarjeta-competencia__cabecera:hover {
  background-color: var(--color-fondo);
}

.tarjeta-competencia__cabecera-izq {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.tarjeta-competencia__insignia {
  width: 48px;
  height: 48px;
  min-width: 48px;
  border-radius: var(--radio-md);
  background-color: var(--color-primario);
  color: var(--color-superficie);
  font-weight: 700;
  font-size: var(--fuente-titulo-3);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--sombra-sm);
}

.tarjeta-competencia__info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.tarjeta-competencia__titulo {
  font-size: var(--fuente-cuerpo);
  font-weight: 700;
  color: var(--color-texto);
  margin: 0;
  line-height: 1.35;
}

.tarjeta-competencia__subtitulo {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  margin: 0;
}

.tarjeta-competencia__toggle {
  width: 32px;
  height: 32px;
  min-width: 32px;
  border-radius: var(--radio-md);
  background-color: var(--color-superficie-neutra);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--color-texto);
  transition: background-color 0.15s ease-in-out;
}

.tarjeta-competencia__toggle:hover {
  background-color: var(--color-borde);
}

.tarjeta-competencia__contenido {
  padding: 0 24px 24px 24px;
}

.tarjeta-competencia__descripcion {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  margin: 0 0 18px 0;
  line-height: 1.5;
  padding-left: 64px;
}

.tarjeta-competencia__grupos {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.tarjeta-competencia__grupo {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tarjeta-competencia__grupo-cabecera {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fuente-secundario);
  color: var(--color-texto);
}

.tarjeta-competencia__grupo-icono {
  color: var(--color-texto-secundario);
  flex-shrink: 0;
}

.tarjeta-competencia__grupo-titulo {
  font-weight: 700;
  color: var(--color-texto);
}

.tarjeta-competencia__grupo-contador {
  font-weight: 400;
  color: var(--color-texto-secundario);
}

.tarjeta-competencia__grupo-lista {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tarjeta-competencia__fila-entregable {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background-color: var(--color-superficie-neutra);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
  padding: 12px 18px;
  transition: border-color 0.15s ease-in-out;
}

.tarjeta-competencia__fila-entregable:hover {
  border-color: var(--color-borde-campo);
}

.tarjeta-competencia__fila-izq {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.tarjeta-competencia__icono-box {
  width: 36px;
  height: 36px;
  min-width: 36px;
  border-radius: var(--radio-md);
  background-color: var(--color-borde);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-icono-utilitario);
}

.tarjeta-competencia__fila-detalles {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.tarjeta-competencia__fila-titulo-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.tarjeta-competencia__fila-nombre {
  font-size: var(--fuente-secundario);
  font-weight: 700;
  color: var(--color-texto);
}

.tarjeta-competencia__fila-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--radio-sm);
  background-color: var(--color-borde);
  color: var(--color-icono-utilitario);
  font-size: var(--fuente-pequeno);
  font-weight: 500;
  white-space: nowrap;
}

.tarjeta-competencia__fila-peso-row {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: var(--fuente-pequeno);
}

.tarjeta-competencia__fila-peso-label {
  color: var(--color-texto-secundario);
}

.tarjeta-competencia__fila-peso-valor {
  color: var(--color-primario);
  font-weight: 700;
}

.tarjeta-competencia__fila-der {
  flex-shrink: 0;
}

.tarjeta-competencia__btn-detalle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: var(--radio-md);
  background-color: var(--color-borde);
  color: var(--color-texto);
  font-size: var(--fuente-secundario);
  font-weight: 600;
  border: none;
  cursor: pointer;
  transition: background-color 0.15s ease-in-out;
}

.tarjeta-competencia__btn-detalle:hover {
  background-color: var(--color-borde-campo);
}

.tarjeta-competencia__vacio {
  padding: 16px;
  background-color: var(--color-fondo);
  border-radius: var(--radio-md);
  border: 1px dashed var(--color-borde-campo);
}

.tarjeta-competencia__sin-entregables {
  font-size: var(--fuente-secundario);
  color: var(--color-texto-secundario);
  margin: 0;
  line-height: 1.5;
}

.acciones-distribucion {
  display: flex;
  align-items: center;
  gap: 10px;
}

.barra-busqueda-acciones {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  width: 100%;
}

.campo-busqueda-wrapper {
  flex: 1;
  min-width: 0;
}

.btn-crear-entregable {
  white-space: nowrap;
  flex-shrink: 0;
}

.btn-icono-ponderaciones {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 10px;
  border-radius: var(--radio-sm);
  border: 1px solid var(--color-borde);
  background-color: var(--color-superficie);
  color: var(--color-primario);
  cursor: pointer;
  transition: all 0.15s ease-in-out;
}

.btn-icono-ponderaciones:hover:not(:disabled) {
  background-color: var(--color-fondo);
  border-color: var(--color-borde-campo);
}

.btn-icono-ponderaciones:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

@media (max-width: 767px) {
  .academico-fila-superior {
    flex-direction: column;
    align-items: flex-start;
  }
  .curso-banner-card__periodo {
    margin-left: 0;
  }
}
</style>
