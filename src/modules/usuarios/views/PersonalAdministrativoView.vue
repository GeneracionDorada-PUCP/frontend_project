<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import {
  Eye,
  GraduationCap,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
  Users,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useRefrescoPeriodico } from '@/shared/composables/useRefrescoPeriodico';

import ListaAdministrativos from '../components/ListaAdministrativos.vue';
import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import MenuAccionesPersona, { type AccionMenu } from '../components/MenuAccionesPersona.vue';
import { useActivoDocente } from '../composables/useActivoDocente';
import { etiquetaAccionActivo } from '../utils/activoDocente';
import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import PastillaEstadoCuenta from '../components/PastillaEstadoCuenta.vue';
import PastillasRol from '../components/PastillasRol.vue';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import { useListasPersonasStore } from '../stores/listasPersonasStore';
import { useRolesStore } from '../stores/rolesStore';
import { filtrarPorEstadoDeCuenta, type FiltroEstadoPorCuenta } from '../utils/estadoPorCuenta';
import { OPCIONES_FILTRO_APODERADO, OPCIONES_FILTRO_DOCENTE } from '../utils/opcionesFiltroEstado';
import {
  activoParaServidor,
  BADGE_ESTADO_DOCENTE,
  estadoDeDocente,
  ETIQUETA_ESTADO_DOCENTE,
  filtrarPorEstado,
  type FiltroEstadoDocente,
} from '../utils/estadoDocente';
import type {
  ApoderadoItem,
  ComponenteCurricularItem,
  DocenteItem,
  EstudianteItem,
  TipoPersona,
} from '../types/usuarios';

const PESTANAS_VALIDAS = ['docente', 'estudiante', 'apoderado', 'administrativo'] as const;

/** Pestaña pedida en la ruta (`?pestana=`); un valor ausente o inválido deja la de Docentes. */
function pestanaInicial(valor: unknown): TipoPersona | 'administrativo' {
  return PESTANAS_VALIDAS.find((pestana) => pestana === valor) ?? 'docente';
}

const router = useRouter();
const tabActivo = ref<TipoPersona | 'administrativo'>(pestanaInicial(useRoute().query.pestana));
/** Los modales de persona solo se abren desde las pestañas de personas, nunca desde Administrativos. */
const tipoPersonaActivo = computed<TipoPersona>(() =>
  tabActivo.value === 'administrativo' ? 'docente' : tabActivo.value,
);
const enPestanaDePersonas = computed(() => tabActivo.value !== 'administrativo');
const rolesStore = useRolesStore();
const { administrativos } = storeToRefs(rolesStore);
// Años y cursos se piden una sola vez mientras la pantalla está montada y las ventanas los comparten.
const catalogos = useCatalogosUsuariosStore();
const { anios: aniosEscolares } = storeToRefs(catalogos);

// Listas de personas
const {
  docentes,
  estudiantes,
  apoderados,
  cargadas: listasCargadas,
} = storeToRefs(useListasPersonasStore());

// Filtros y estados
const busqueda = ref('');
const filtroEstadoDocente = ref<FiltroEstadoDocente>('todos');
const filtroEstadoApoderado = ref<FiltroEstadoPorCuenta>('todos');
const filtroAnioDocente = ref('');
const filtroComponenteDocente = ref('');
const conflictoComponenteDocente = ref('');
const componentesDocente = ref<ComponenteCurricularItem[]>([]);
const pagina = ref(1);
const tamanoPagina = 10;
const cargando = ref(false);
const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// Modales
const modalDetalleAbierto = ref(false);
const modalCursosAbierto = ref(false);
const modalTutoriaAbierto = ref(false);
const modalRolesAbierto = ref(false);

// Selecciones activas
const personaSeleccionada = ref<DocenteItem | EstudianteItem | ApoderadoItem | null>(null);
const docenteSeleccionado = ref<DocenteItem | null>(null);
const personaRolesId = ref<string | null>(null);

/** En la pestaña Docentes el rol Docente es el de la propia lista: solo se muestran los adicionales. */
const ROLES_OCULTOS_EN_DOCENTES = ['Docente'] as const;

/** Parámetro `activo` de la consulta de docentes: solo «activos» e «inactivos» lo piden al servidor. */
function filtroActivo(): { activo?: boolean } {
  const activo = activoParaServidor(filtroEstadoDocente.value);
  return activo === undefined ? {} : { activo };
}

const opcionesAnioDocente = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todos los años' },
  ...aniosEscolares.value.map((a) => ({ valor: a.id, etiqueta: `Año escolar ${a.anio}` })),
]);

const opcionesComponenteDocente = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todos los cursos habilitados' },
  ...componentesDocente.value.map((c) => ({ valor: c.id, etiqueta: `${c.codigo} — ${c.nombre}` })),
]);

/** Pide los docentes con los filtros de estado, año y curso que estén elegidos. */
function consultarDocentes(): Promise<DocenteItem[]> {
  return usuariosService.listarDocentes({
    ...filtroActivo(),
    ...(filtroAnioDocente.value ? { anioEscolarId: filtroAnioDocente.value } : {}),
    ...(filtroComponenteDocente.value
      ? { componenteCurricularId: filtroComponenteDocente.value }
      : {}),
  });
}

/** Listas que quedaron desactualizadas tras un cambio y se vuelven a pedir cuando se abre su pestaña. */
const listasObsoletas = new Set<TipoPersona>();

/**
 * Las listas se guardan en memoria; esto las vuelve a pedir solas cada cierto tiempo (y al volver a la pestaña
 * del navegador) para traer lo que otras personas cambiaron. Sin indicadores de carga ni avisos de error: si
 * una falla, se conserva la anterior.
 */
async function refrescarEnSegundoPlano(): Promise<void> {
  if (cargando.value) {
    return;
  }
  const [resDocentes, resEstudiantes, resApoderados] = await Promise.allSettled([
    consultarDocentes(),
    usuariosService.listarEstudiantes(),
    usuariosService.listarApoderados(),
    rolesStore.cargarAdministrativos(undefined, { silencioso: true }),
  ]);
  if (resDocentes.status === 'fulfilled') {
    docentes.value = resDocentes.value;
  }
  if (resEstudiantes.status === 'fulfilled') {
    estudiantes.value = resEstudiantes.value;
  }
  if (resApoderados.status === 'fulfilled') {
    apoderados.value = resApoderados.value;
  }
}

const { marcarActualizado } = useRefrescoPeriodico(refrescarEnSegundoPlano);

/** @param conIndicador sin él (al volver a la pantalla con las listas ya en memoria) la carga es en segundo plano */
async function cargarDatos(conIndicador = true): Promise<void> {
  cargando.value = conIndicador;
  limpiarError();
  listasObsoletas.clear();
  try {
    const anioFiltro = filtroAnioDocente.value;
    // Todo sale junto: las tres listas, los años y, si hay un año en el filtro, sus cursos vigentes.
    const [resDocentes, resEstudiantes, resApoderados] = await Promise.all([
      consultarDocentes(),
      usuariosService.listarEstudiantes(),
      usuariosService.listarApoderados(),
      catalogos.cargarAnios(),
      anioFiltro ? catalogos.cargarCursosDelAnio(anioFiltro) : Promise.resolve(),
    ]);
    docentes.value = resDocentes;
    estudiantes.value = resEstudiantes;
    apoderados.value = resApoderados;
    listasCargadas.value = true;
    if (anioFiltro) {
      componentesDocente.value = catalogos.cursosDelAnio(anioFiltro);
    } else {
      componentesDocente.value = [];
      filtroComponenteDocente.value = '';
    }
  } catch (err) {
    manejarError(err);
  } finally {
    cargando.value = false;
    marcarActualizado();
  }
}

/** «Actualizar»: los catálogos también se piden de nuevo, porque otros módulos pueden haberlos cambiado. */
async function actualizar(): Promise<void> {
  catalogos.invalidar();
  await cargarDatos();
}

/** Vuelve a pedir solo la lista de una pestaña, sin el indicador de carga de toda la tabla. */
async function recargarLista(tipo: TipoPersona): Promise<void> {
  try {
    if (tipo === 'docente') {
      docentes.value = await consultarDocentes();
    } else if (tipo === 'estudiante') {
      estudiantes.value = await usuariosService.listarEstudiantes();
    } else {
      apoderados.value = await usuariosService.listarApoderados();
    }
  } catch (err) {
    manejarError(err);
  }
}

/**
 * Tras guardar roles o editar a una persona se vuelve a pedir solo la lista de la pestaña abierta.
 * Los mismos datos aparecen en las otras listas (la misma persona puede ser docente y apoderado, y
 * cada estudiante muestra a su apoderado), así que quedan marcadas para pedirse al abrir su pestaña.
 */
async function refrescarTrasCambio(): Promise<void> {
  const activa = tipoPersonaActivo.value;
  for (const tipo of ['docente', 'estudiante', 'apoderado'] as const) {
    if (tipo !== activa) {
      listasObsoletas.add(tipo);
    }
  }
  await recargarLista(activa);
}

watch(tabActivo, (tab) => {
  if (tab !== 'administrativo' && listasObsoletas.delete(tab)) {
    void recargarLista(tab);
  }
});

// Al volver con las listas ya en memoria se muestran al instante y se actualizan sin cargador.
onMounted(() => {
  catalogos.invalidar();
  void cargarDatos(!listasCargadas.value);
});
// Los catálogos viven solo mientras la pantalla está montada: otros módulos pueden cambiarlos entre visitas.
onBeforeUnmount(catalogos.invalidar);
// El contador de la pestaña Administrativos necesita la lista aunque esa pestaña no esté abierta.
onMounted(() => void rolesStore.cargarAdministrativos());

// --- FILTRADOS ---
const docentesFiltrados = computed(() => {
  const lista = filtrarPorEstado(docentes.value, filtroEstadoDocente.value);

  const query = busqueda.value.toLowerCase().trim();
  if (!query) {
    return lista;
  }

  return lista.filter((d) => {
    const nombres =
      `${d.persona.nombres} ${d.persona.apellidoPaterno} ${d.persona.apellidoMaterno || ''}`.toLowerCase();
    const dni = d.persona.dni.toLowerCase();
    const codigo = d.codigoDocente.toLowerCase();
    const correo = (d.persona.correo || '').toLowerCase();
    return (
      nombres.includes(query) ||
      dni.includes(query) ||
      codigo.includes(query) ||
      correo.includes(query)
    );
  });
});

const estudiantesFiltrados = computed(() => {
  const lista = estudiantes.value;
  const query = busqueda.value.toLowerCase().trim();
  if (!query) {
    return lista;
  }

  return lista.filter((e) => {
    const nombres =
      `${e.persona.nombres} ${e.persona.apellidoPaterno} ${e.persona.apellidoMaterno || ''}`.toLowerCase();
    const dni = e.persona.dni.toLowerCase();
    const codigo = e.codigoEstudiante.toLowerCase();
    const correo = (e.persona.correo || '').toLowerCase();
    return (
      nombres.includes(query) ||
      dni.includes(query) ||
      codigo.includes(query) ||
      correo.includes(query)
    );
  });
});

const apoderadosFiltrados = computed(() => {
  const lista = filtrarPorEstadoDeCuenta(apoderados.value, filtroEstadoApoderado.value);
  const query = busqueda.value.toLowerCase().trim();
  if (!query) {
    return lista;
  }

  return lista.filter((a) => {
    const nombres =
      `${a.persona.nombres} ${a.persona.apellidoPaterno} ${a.persona.apellidoMaterno || ''}`.toLowerCase();
    const dni = a.persona.dni.toLowerCase();
    const correo = (a.persona.correo || '').toLowerCase();
    const tel = (a.persona.telefono || '').toLowerCase();
    return (
      nombres.includes(query) ||
      dni.includes(query) ||
      correo.includes(query) ||
      tel.includes(query)
    );
  });
});

const conteoFiltrado = computed(() => {
  if (tabActivo.value === 'docente') {
    return docentesFiltrados.value.length;
  }
  if (tabActivo.value === 'estudiante') {
    return estudiantesFiltrados.value.length;
  }
  return apoderadosFiltrados.value.length;
});

const docentesPaginados = computed(() =>
  docentesFiltrados.value.slice((pagina.value - 1) * tamanoPagina, pagina.value * tamanoPagina),
);
const estudiantesPaginados = computed(() =>
  estudiantesFiltrados.value.slice((pagina.value - 1) * tamanoPagina, pagina.value * tamanoPagina),
);
const apoderadosPaginados = computed(() =>
  apoderadosFiltrados.value.slice((pagina.value - 1) * tamanoPagina, pagina.value * tamanoPagina),
);
watch([busqueda, filtroEstadoDocente, filtroEstadoApoderado, tabActivo], () => {
  pagina.value = 1;
});

watch([filtroAnioDocente, filtroComponenteDocente], async ([anio, componente], [anioAnterior]) => {
  if (tabActivo.value !== 'docente' || (anio === anioAnterior && componente === undefined)) {
    return;
  }
  pagina.value = 1;
  if (anio && anio !== anioAnterior) {
    await catalogos.cargarCursosDelAnio(anio);
    componentesDocente.value = catalogos.cursosDelAnio(anio);
    conflictoComponenteDocente.value =
      filtroComponenteDocente.value &&
      !componentesDocente.value.some((curso) => curso.id === filtroComponenteDocente.value)
        ? 'El curso seleccionado no está vigente en el año elegido. Corrige el curso para aplicar ese filtro.'
        : '';
  }
  if (!anio) {
    componentesDocente.value = [];
    conflictoComponenteDocente.value = '';
  } else if (componente && !componentesDocente.value.some((curso) => curso.id === componente)) {
    conflictoComponenteDocente.value =
      'El curso seleccionado no está vigente en el año elegido. Corrige el curso para aplicar ese filtro.';
  } else {
    conflictoComponenteDocente.value = '';
  }
  try {
    docentes.value = await usuariosService.listarDocentes({
      ...filtroActivo(),
      ...(anio ? { anioEscolarId: anio } : {}),
      ...(componente && !conflictoComponenteDocente.value
        ? { componenteCurricularId: componente }
        : {}),
    });
  } catch (error) {
    manejarError(error);
  }
});

function limpiarFiltrosDocentes(): void {
  filtroAnioDocente.value = '';
  filtroComponenteDocente.value = '';
  conflictoComponenteDocente.value = '';
  componentesDocente.value = [];
}
watch(conteoFiltrado, (total) => {
  pagina.value = Math.min(pagina.value, Math.max(1, Math.ceil(total / tamanoPagina)));
});

/** Atajos del menú de cada fila; el bloqueo lo agrega el propio menú. Los estudiantes no tienen menú. */
const ACCIONES_APODERADO: AccionMenu[] = [
  { clave: 'editar', etiqueta: 'Editar datos' },
  { clave: 'roles', etiqueta: 'Gestionar roles' },
];
const ACCIONES_BASE_DOCENTE: AccionMenu[] = [
  { clave: 'editar', etiqueta: 'Editar datos' },
  { clave: 'cursos', etiqueta: 'Asignar cursos' },
  { clave: 'tutoria', etiqueta: 'Asignar tutoría' },
  { clave: 'roles', etiqueta: 'Gestionar roles' },
];

/** El menú del docente suma, al final, inactivarlo (por ejemplo, de licencia) o activarlo según esté hoy. */
function accionesDeDocente(doc: DocenteItem): AccionMenu[] {
  return [
    ...ACCIONES_BASE_DOCENTE,
    { clave: 'activo', etiqueta: etiquetaAccionActivo(doc.activo), alFinal: true },
  ];
}

const { cambiarActivo } = useActivoDocente();

// --- ACCIONES MODALES ---
function irARegistrarPersona(): void {
  void router.push({ name: 'admin-personal-administrativo-nuevo' });
}

function abrirDetalle(item: DocenteItem | EstudianteItem | ApoderadoItem): void {
  personaSeleccionada.value = item;
  modalDetalleAbierto.value = true;
}

function abrirAsignarCursos(doc: DocenteItem): void {
  docenteSeleccionado.value = doc;
  modalDetalleAbierto.value = false;
  modalCursosAbierto.value = true;
}

function abrirAsignarTutoria(doc: DocenteItem): void {
  docenteSeleccionado.value = doc;
  modalDetalleAbierto.value = false;
  modalTutoriaAbierto.value = true;
}

/** Como Tutoría y Cursos: la ficha se cierra y queda solo la ventana de roles. */
function abrirGestionarRoles(personaId: string): void {
  personaRolesId.value = personaId;
  modalDetalleAbierto.value = false;
  modalRolesAbierto.value = true;
}

function obtenerCursosDocente(
  doc: DocenteItem,
): Array<{ id: string; nombre: string; codigo?: string }> {
  const vigentes = filtroAnioDocente.value
    ? new Set(componentesDocente.value.map((curso) => curso.id))
    : null;
  if (doc.componentesCurriculares && doc.componentesCurriculares.length > 0) {
    return doc.componentesCurriculares.filter((curso) => !vigentes || vigentes.has(curso.id));
  }
  if (doc.docente_componente && doc.docente_componente.length > 0) {
    return doc.docente_componente
      .filter((dc) => !vigentes || vigentes.has(dc.componente_curricular_id))
      .map((dc) => ({
        id: dc.componente_curricular.id,
        nombre: dc.componente_curricular.nombre,
        codigo: dc.componente_curricular.codigo,
      }));
  }
  return [];
}

function obtenerApoderadosEstudiante(
  est: EstudianteItem,
): Array<{ id?: string; nombreCompleto: string; parentesco: string; esPrincipal?: boolean }> {
  if (est.apoderados && est.apoderados.length > 0) {
    return est.apoderados.map((a) => ({
      id: a.id,
      parentesco: a.parentesco,
      esPrincipal: a.esPrincipal ?? a.es_principal,
      nombreCompleto: a.persona
        ? `${a.persona.nombres} ${a.persona.apellidoPaterno} ${a.persona.apellidoMaterno || ''}`.trim()
        : 'Apoderado',
    }));
  }
  if (est.estudiante_apoderado && est.estudiante_apoderado.length > 0) {
    return est.estudiante_apoderado.map((ea) => ({
      id: ea.apoderado?.id,
      parentesco: ea.parentesco,
      esPrincipal: ea.es_principal ?? ea.esPrincipal,
      nombreCompleto: ea.apoderado?.persona
        ? `${ea.apoderado.persona.nombres} ${ea.apoderado.persona.apellidoPaterno}`.trim()
        : 'Apoderado',
    }));
  }
  return [];
}

function obtenerEstudiantesApoderado(
  apod: ApoderadoItem,
): Array<{ id?: string; nombreCompleto: string; parentesco: string; codigoEstudiante?: string }> {
  if (apod.estudiantes && apod.estudiantes.length > 0) {
    return apod.estudiantes.map((e) => ({
      id: e.id,
      codigoEstudiante: e.codigoEstudiante,
      parentesco: e.parentesco,
      nombreCompleto: e.persona
        ? `${e.persona.nombres} ${e.persona.apellidoPaterno} ${e.persona.apellidoMaterno || ''}`.trim()
        : 'Estudiante',
    }));
  }
  if (apod.estudiante_apoderado && apod.estudiante_apoderado.length > 0) {
    return apod.estudiante_apoderado.map((ea) => ({
      id: ea.estudiante?.id,
      codigoEstudiante: ea.estudiante?.codigoEstudiante ?? ea.estudiante?.codigo_estudiante,
      parentesco: ea.parentesco,
      nombreCompleto: ea.estudiante?.persona
        ? `${ea.estudiante.persona.nombres} ${ea.estudiante.persona.apellidoPaterno}`.trim()
        : 'Estudiante',
    }));
  }
  return [];
}

/** Guardar cursos cambia solo a ese docente: se pide de nuevo la lista de docentes y el catálogo de cursos. */
async function onCursosGuardados(docenteActualizado: DocenteItem): Promise<void> {
  // Actualizar en la lista local inmediatamente
  const idx = docentes.value.findIndex((d) => d.id === docenteActualizado.id);
  if (idx !== -1) {
    docentes.value[idx] = docenteActualizado;
  }
  if (personaSeleccionada.value && personaSeleccionada.value.id === docenteActualizado.id) {
    personaSeleccionada.value = docenteActualizado;
  }
  catalogos.invalidarCursos();
  await recargarLista('docente');
}

/** La tutoría cambia el rol Tutor de ese docente, que solo se muestra en la lista de docentes. */
async function onTutoriaGuardada(): Promise<void> {
  await recargarLista('docente');
}

/** Recarga la lista (pastillas de la tabla); los roles de la ficha ya los refresca el store compartido. */
async function onRolesGuardados(): Promise<void> {
  await Promise.all([refrescarTrasCambio(), rolesStore.cargarAdministrativos()]);
  cerrarFichaSiSalioDeLaLista();
}

/**
 * Si la lista recargada ya no trae a la persona de la ficha (por ejemplo, se le quitó Docente), se
 * cierran la ficha y la edición: sus datos son de antes del cambio y editarla los volvería a escribir.
 */
function cerrarFichaSiSalioDeLaLista(): void {
  const listas = {
    docente: docentes.value,
    estudiante: estudiantes.value,
    apoderado: apoderados.value,
  };
  const id = personaSeleccionada.value?.id;
  if (!listas[tipoPersonaActivo.value].some((persona) => persona.id === id)) {
    modalDetalleAbierto.value = false;
  }
}

/** Los roles cambiados desde Administrativos pueden sumar o quitar docentes y apoderados. */
function marcarListasTrasRolesDeAdministrativos(): void {
  listasObsoletas.add('docente');
  listasObsoletas.add('apoderado');
}

/** La edición es una pantalla propia: al guardar o cancelar vuelve a esta pestaña y recarga la lista. */
function abrirModalEditar(persona: DocenteItem | EstudianteItem | ApoderadoItem): void {
  void router.push({
    name: 'admin-personal-administrativo-editar',
    params: { tipo: tipoPersonaActivo.value, id: persona.id },
  });
}

/** Atajo elegido en el menú de una fila de docente o de apoderado. */
function alElegirAccion(item: DocenteItem | ApoderadoItem, clave: string): void {
  if (clave === 'editar') {
    abrirModalEditar(item);
  } else if (clave === 'roles') {
    abrirGestionarRoles(item.persona.id);
  }
}

function alElegirAccionDocente(doc: DocenteItem, clave: string): void {
  if (clave === 'cursos') {
    abrirAsignarCursos(doc);
  } else if (clave === 'tutoria') {
    abrirAsignarTutoria(doc);
  } else if (clave === 'activo') {
    void alCambiarActivo(doc);
  } else {
    alElegirAccion(doc, clave);
  }
}

async function alCambiarActivo(doc: DocenteItem): Promise<void> {
  if (await cambiarActivo(doc.id, formatearNombre(doc.persona), doc.activo)) {
    await recargarLista('docente');
  }
}

function formatearNombre(persona: {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno?: string | null;
}): string {
  return `${persona.nombres} ${persona.apellidoPaterno} ${persona.apellidoMaterno || ''}`.trim();
}
</script>

<template>
  <section class="personal-admin-view">
    <!-- Encabezado Principal -->
    <PageHeader
      titulo="Personal Administrativo y Comunidad"
      subtitulo="Gestión centralizada de docentes, estudiantes y apoderados de la institución educativa."
    >
      <template #acciones>
        <BaseBoton variante="primario" @click="irARegistrarPersona" :icono="UserPlus">
          Registrar persona
        </BaseBoton>
      </template>
    </PageHeader>

    <!-- Pestañas de Navegación por Tipo de Persona -->
    <div class="tabs-container">
      <div class="tabs-list" role="tablist">
        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'docente' }"
          role="tab"
          :aria-selected="tabActivo === 'docente'"
          @click="tabActivo = 'docente'"
        >
          <GraduationCap :size="18" />
          <span>Docentes</span>
          <span v-if="listasCargadas" class="tab-badge">{{ docentes.length }}</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'estudiante' }"
          role="tab"
          :aria-selected="tabActivo === 'estudiante'"
          @click="tabActivo = 'estudiante'"
        >
          <User :size="18" />
          <span>Estudiantes</span>
          <span v-if="listasCargadas" class="tab-badge">{{ estudiantes.length }}</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'apoderado' }"
          role="tab"
          :aria-selected="tabActivo === 'apoderado'"
          @click="tabActivo = 'apoderado'"
        >
          <Users :size="18" />
          <span>Apoderados</span>
          <span v-if="listasCargadas" class="tab-badge">{{ apoderados.length }}</span>
        </button>

        <button
          type="button"
          class="tab-btn"
          :class="{ activo: tabActivo === 'administrativo' }"
          role="tab"
          :aria-selected="tabActivo === 'administrativo'"
          @click="tabActivo = 'administrativo'"
        >
          <ShieldCheck :size="18" />
          <span>Administrativos</span>
          <span v-if="rolesStore.resumen" class="tab-badge">{{ administrativos.length }}</span>
        </button>
      </div>
    </div>

    <!-- La pestaña Administrativos trae su propia búsqueda, filtro, tabla y ventanas -->
    <ListaAdministrativos
      v-if="!enPestanaDePersonas"
      @roles-guardados="marcarListasTrasRolesDeAdministrativos"
    />

    <!-- Barra de Filtros y Búsqueda -->
    <div v-if="enPestanaDePersonas" class="filtros-panel filtros-bloques">
      <section class="filtros-card filtros-comunes" aria-labelledby="filtros-comunes-titulo">
        <h3 id="filtros-comunes-titulo" class="filtros-bloque-titulo">Filtros comunes</h3>
        <div class="filtros-comunes-controles">
          <div class="filtro-busqueda">
            <BaseInput
              v-model="busqueda"
              tipo="search"
              etiqueta="Buscar por nombre, apellido o DNI"
              placeholder="Nombre, apellido, DNI o código..."
            />
          </div>
          <div v-if="tabActivo === 'docente'" class="filtro-select">
            <BaseSelect
              v-model="filtroEstadoDocente"
              etiqueta="Estado"
              :opciones="OPCIONES_FILTRO_DOCENTE"
            />
          </div>
          <div v-else-if="tabActivo === 'apoderado'" class="filtro-select">
            <BaseSelect
              v-model="filtroEstadoApoderado"
              etiqueta="Estado"
              :opciones="OPCIONES_FILTRO_APODERADO"
            />
          </div>
          <div class="filtros-acciones filtros-comunes-acciones">
            <BaseBoton
              variante="secundario"
              :cargando="cargando"
              :icono="RefreshCw"
              @click="actualizar"
            >
              Actualizar
            </BaseBoton>
          </div>
        </div>
      </section>

      <section
        v-if="tabActivo === 'docente'"
        class="filtros-card filtros-habilitaciones"
        aria-labelledby="filtros-habilitaciones-titulo"
      >
        <div class="filtros-bloque-cabecera">
          <div>
            <h3 id="filtros-habilitaciones-titulo" class="filtros-bloque-titulo">
              Habilitaciones docentes
            </h3>
            <p class="filtros-ayuda">Filtra cursos vigentes y docentes habilitados para enseñar.</p>
          </div>
          <BaseBoton
            variante="secundario"
            :deshabilitado="!filtroAnioDocente && !filtroComponenteDocente"
            @click="limpiarFiltrosDocentes"
          >
            Limpiar filtros
          </BaseBoton>
        </div>
        <div class="filtros-comunes-controles">
          <div class="filtro-select">
            <BaseSelect
              v-model="filtroAnioDocente"
              etiqueta="Año escolar"
              :opciones="opcionesAnioDocente"
            />
          </div>
          <div class="filtro-select">
            <BaseSelect
              v-model="filtroComponenteDocente"
              etiqueta="Curso que puede enseñar"
              :opciones="opcionesComponenteDocente"
              :deshabilitado="!filtroAnioDocente"
            />
          </div>
        </div>
        <p v-if="conflictoComponenteDocente" class="filtros-conflicto" role="alert">
          {{ conflictoComponenteDocente }}
        </p>
      </section>
    </div>

    <!-- Feedback de Error -->
    <BaseAlerta
      v-if="mensaje"
      :tipo="tipoAlerta"
      cerrable
      class="alerta-error"
      @cerrar="limpiarError"
      >{{ mensaje }}</BaseAlerta
    >

    <div v-if="enPestanaDePersonas" class="registros-panel" :aria-busy="cargando">
      <!-- Estado de Carga -->
      <div v-if="cargando" class="estado-loading-panel">
        <LoaderCircle class="spinner" :size="32" />
        <p>Cargando información del personal...</p>
      </div>

      <!-- CONTENIDO: TAB DOCENTES -->
      <div v-else-if="tabActivo === 'docente'">
        <div v-if="docentesFiltrados.length === 0" class="panel-vacio">
          <BaseEstadoVacio
            mensaje="No se encontraron docentes"
            :descripcion="
              busqueda ||
              filtroEstadoDocente !== 'todos' ||
              filtroAnioDocente ||
              filtroComponenteDocente
                ? 'Prueba modificando tus términos de búsqueda o filtros.'
                : 'Aún no hay docentes registrados en la institución.'
            "
          />
        </div>

        <div v-else class="tabla-contenedor">
          <table class="tabla-moderna" aria-label="Docentes">
            <thead>
              <tr>
                <th scope="col">Docente</th>
                <th scope="col">DNI</th>
                <th scope="col">Código</th>
                <th scope="col">Cursos que puede enseñar</th>
                <th scope="col">Estado</th>
                <th scope="col" class="th-acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="doc in docentesPaginados" :key="doc.id" class="fila-interactiva">
                <td>
                  <div class="celda-persona">
                    <div class="avatar-circulo doc-bg">
                      {{ doc.persona.nombres.charAt(0) }}{{ doc.persona.apellidoPaterno.charAt(0) }}
                    </div>
                    <div class="datos-persona">
                      <span class="nombre-persona">{{ formatearNombre(doc.persona) }}</span>
                      <PastillasRol :roles="doc.roles ?? []" :ocultar="ROLES_OCULTOS_EN_DOCENTES" />
                      <span v-if="doc.persona.correo" class="correo-persona">{{
                        doc.persona.correo
                      }}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span class="badge-dni">{{ doc.persona.dni }}</span>
                </td>
                <td>
                  <span class="codigo-tag">{{ doc.codigoDocente }}</span>
                </td>
                <td>
                  <div class="chips-cursos">
                    <template v-if="obtenerCursosDocente(doc).length > 0">
                      <span
                        v-for="curso in obtenerCursosDocente(doc).slice(0, 3)"
                        :key="curso.id"
                        class="curso-chip"
                        :title="curso.nombre"
                      >
                        {{ curso.nombre }}
                      </span>
                      <span v-if="obtenerCursosDocente(doc).length > 3" class="curso-chip-mas">
                        +{{ obtenerCursosDocente(doc).length - 3 }}
                      </span>
                    </template>
                    <span v-else class="sin-cursos">Sin habilitaciones curriculares</span>
                  </div>
                </td>
                <td>
                  <BaseBadgeEstado
                    :estado="BADGE_ESTADO_DOCENTE[estadoDeDocente(doc)]"
                    :etiqueta="ETIQUETA_ESTADO_DOCENTE[estadoDeDocente(doc)]"
                  />
                </td>
                <td class="td-acciones">
                  <div class="acciones-fila">
                    <BaseBoton
                      variante="secundario"
                      title="Ver Ficha y Resumen"
                      @click="abrirDetalle(doc)"
                      :icono="Eye"
                    >
                      Ver Ficha
                    </BaseBoton>
                    <MenuAccionesPersona
                      :persona-id="doc.persona.id"
                      :nombre="formatearNombre(doc.persona)"
                      :acciones="accionesDeDocente(doc)"
                      @accion="alElegirAccionDocente(doc, $event)"
                      @bloqueo-cambiado="recargarLista('docente')"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- CONTENIDO: TAB ESTUDIANTES -->
      <div v-else-if="tabActivo === 'estudiante'">
        <div v-if="estudiantesFiltrados.length === 0" class="panel-vacio">
          <BaseEstadoVacio
            mensaje="No se encontraron estudiantes"
            :descripcion="
              busqueda
                ? 'Prueba modificando tus términos de búsqueda.'
                : 'Aún no hay estudiantes registrados.'
            "
          />
        </div>

        <div v-else class="tabla-contenedor">
          <table class="tabla-moderna" aria-label="Estudiantes">
            <thead>
              <tr>
                <th scope="col">Estudiante</th>
                <th scope="col">DNI</th>
                <th scope="col">Código Estudiante</th>
                <th scope="col">Apoderado(s) Vinculado(s)</th>
                <th scope="col">Estado</th>
                <th scope="col" class="th-acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="est in estudiantesPaginados" :key="est.id" class="fila-interactiva">
                <td>
                  <div class="celda-persona">
                    <div class="avatar-circulo est-bg">
                      {{ est.persona.nombres.charAt(0) }}{{ est.persona.apellidoPaterno.charAt(0) }}
                    </div>
                    <div class="datos-persona">
                      <span class="nombre-persona">{{ formatearNombre(est.persona) }}</span>
                      <span v-if="est.persona.correo" class="correo-persona">{{
                        est.persona.correo
                      }}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span class="badge-dni">{{ est.persona.dni }}</span>
                </td>
                <td>
                  <span class="codigo-tag">{{ est.codigoEstudiante }}</span>
                </td>
                <td>
                  <div v-if="obtenerApoderadosEstudiante(est).length > 0" class="apoderados-lista">
                    <div
                      v-for="(ea, idx) in obtenerApoderadosEstudiante(est)"
                      :key="idx"
                      class="apoderado-chip"
                    >
                      <span class="chip-relacion">{{ ea.parentesco }}:</span>
                      <span class="chip-nombre">{{ ea.nombreCompleto }}</span>
                    </div>
                  </div>
                  <span v-else class="sin-cursos">Sin apoderado asignado</span>
                </td>
                <td>
                  <!-- El estudiante no tiene cuenta de acceso: su único estado es el del perfil (activo o dado de baja). -->
                  <BaseBadgeEstado
                    :estado="est.activo === false ? 'inactivo' : 'activo'"
                    :etiqueta="est.activo === false ? 'Inactivo' : 'Activo'"
                  />
                </td>
                <td class="td-acciones">
                  <BaseBoton variante="secundario" @click="abrirDetalle(est)" :icono="Eye">
                    Ver Ficha
                  </BaseBoton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- CONTENIDO: TAB APODERADOS -->
      <div v-else-if="tabActivo === 'apoderado'">
        <div v-if="apoderadosFiltrados.length === 0" class="panel-vacio">
          <BaseEstadoVacio
            mensaje="No se encontraron apoderados"
            :descripcion="
              busqueda || filtroEstadoApoderado !== 'todos'
                ? 'Prueba modificando tus términos de búsqueda o filtros.'
                : 'Aún no hay apoderados registrados.'
            "
          />
        </div>

        <div v-else class="tabla-contenedor">
          <table class="tabla-moderna" aria-label="Apoderados">
            <thead>
              <tr>
                <th scope="col">Apoderado</th>
                <th scope="col">DNI</th>
                <th scope="col">Contacto</th>
                <th scope="col">Estudiantes a Cargo</th>
                <th scope="col">Estado</th>
                <th scope="col" class="th-acciones">Acciones</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="apod in apoderadosPaginados" :key="apod.id" class="fila-interactiva">
                <td>
                  <div class="celda-persona">
                    <div class="avatar-circulo apod-bg">
                      {{ apod.persona.nombres.charAt(0)
                      }}{{ apod.persona.apellidoPaterno.charAt(0) }}
                    </div>
                    <div class="datos-persona">
                      <span class="nombre-persona">{{ formatearNombre(apod.persona) }}</span>
                      <span v-if="apod.persona.direccion" class="direccion-persona">{{
                        apod.persona.direccion
                      }}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <span class="badge-dni">{{ apod.persona.dni }}</span>
                </td>
                <td>
                  <div class="contacto-col">
                    <span v-if="apod.persona.telefono" class="contacto-tel">
                      📞 {{ apod.persona.telefono }}
                    </span>
                    <span v-if="apod.persona.correo" class="contacto-mail">
                      ✉️ {{ apod.persona.correo }}
                    </span>
                  </div>
                </td>
                <td>
                  <div
                    v-if="obtenerEstudiantesApoderado(apod).length > 0"
                    class="estudiantes-lista"
                  >
                    <div
                      v-for="(ea, idx) in obtenerEstudiantesApoderado(apod)"
                      :key="idx"
                      class="estudiante-chip"
                    >
                      <span class="chip-relacion">{{ ea.parentesco }}:</span>
                      <span class="chip-nombre">{{ ea.nombreCompleto }}</span>
                    </div>
                  </div>
                  <span v-else class="sin-cursos">Sin estudiantes asociados</span>
                </td>
                <td>
                  <PastillaEstadoCuenta :estado-cuenta="apod.estadoCuenta" />
                </td>
                <td class="td-acciones">
                  <div class="acciones-fila acciones-fila--ajustada">
                    <BaseBoton variante="secundario" @click="abrirDetalle(apod)" :icono="Eye">
                      Ver Ficha
                    </BaseBoton>
                    <MenuAccionesPersona
                      :persona-id="apod.persona.id"
                      :nombre="formatearNombre(apod.persona)"
                      :acciones="ACCIONES_APODERADO"
                      @accion="alElegirAccion(apod, $event)"
                      @bloqueo-cambiado="recargarLista('apoderado')"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <BasePaginacion
        v-if="!cargando"
        v-model:pagina="pagina"
        :total="conteoFiltrado"
        :tamano-pagina="tamanoPagina"
        :etiqueta="`Paginación de ${tabActivo === 'docente' ? 'docentes' : tabActivo === 'estudiante' ? 'estudiantes' : 'apoderados'}`"
      />
    </div>

    <!-- Modales del Módulo -->
    <ModalDetallePersona
      v-model:abierto="modalDetalleAbierto"
      :tipo="tipoPersonaActivo"
      :persona="personaSeleccionada"
      @gestionar-cursos="abrirAsignarCursos"
      @gestionar-tutoria="abrirAsignarTutoria"
      @gestionar-roles="abrirGestionarRoles"
      @editar="abrirModalEditar"
      @bloqueo-cambiado="recargarLista(tipoPersonaActivo)"
    />

    <ModalGestionarRoles
      v-model:abierto="modalRolesAbierto"
      :persona-id="personaRolesId"
      @guardado="onRolesGuardados"
    />

    <ModalAsignarCursos
      v-model:abierto="modalCursosAbierto"
      :docente="docenteSeleccionado"
      @guardado="onCursosGuardados"
    />

    <ModalAsignarTutoria
      v-model:abierto="modalTutoriaAbierto"
      :docente="docenteSeleccionado"
      @guardado="onTutoriaGuardada"
    />
  </section>
</template>

<style scoped>
.personal-admin-view {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xxl);
  width: 100%;
  min-width: 0;
}
.personal-admin-view :deep(.page-header) {
  margin-bottom: 0;
}
.tabs-container {
  border-bottom: 1px solid var(--color-borde);
}
.tabs-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}
.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-md) var(--espacio-lg);
  color: var(--color-texto-secundario);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  font: inherit;
  font-size: var(--texto-secundario);
  white-space: nowrap;
  cursor: pointer;
}
.tab-btn:hover {
  color: var(--color-primario);
  background: var(--color-primario-suave);
}
.tab-btn:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: -2px;
}
.tab-btn.activo {
  color: var(--color-primario);
  border-bottom-color: var(--color-primario);
  font-weight: 600;
}
.tab-badge {
  padding: var(--espacio-xs) var(--espacio-sm);
  border-radius: var(--radio-pildora);
  background: var(--color-fondo);
  font-size: var(--texto-pequeno);
}
.tab-btn.activo .tab-badge {
  background: var(--color-primario-suave);
}
.filtros-panel {
  display: grid;
  gap: var(--espacio-xl);
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}
.filtros-bloques {
  grid-template-columns: minmax(0, 1fr);
  gap: var(--espacio-lg);
  background: transparent;
  border: 0;
  padding: 0;
}
.filtros-card {
  min-width: 0;
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}
.filtros-comunes-controles {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 240px);
  align-items: end;
  gap: var(--espacio-xl);
}
.filtros-comunes .filtros-comunes-controles {
  grid-template-columns: minmax(0, 1fr) minmax(180px, 220px) auto;
}
.filtros-comunes-acciones {
  align-self: end;
  white-space: nowrap;
}
.filtros-bloque-cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--espacio-lg);
  margin-bottom: var(--espacio-lg);
}
.filtros-bloque-cabecera .filtros-bloque-titulo {
  margin-bottom: var(--espacio-xs);
}
@media (max-width: 640px) {
  .filtros-comunes-controles {
    grid-template-columns: 1fr;
  }
  .filtros-comunes .filtros-comunes-controles {
    grid-template-columns: 1fr;
  }
  .filtros-bloque-cabecera {
    flex-direction: column;
  }
}
.filtros-bloque-titulo {
  margin: 0 0 var(--espacio-md);
  color: var(--color-texto);
  font-size: var(--texto-secundario);
  font-weight: 700;
}
.filtros-ayuda {
  margin: calc(-1 * var(--espacio-sm)) 0 var(--espacio-md);
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.filtros-bloque-controles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  align-items: end;
  gap: var(--espacio-xl);
}
.filtros-conflicto {
  margin: var(--espacio-md) 0 0;
  color: var(--color-error, #b91c1c);
  font-size: var(--texto-pequeno);
}
.filtro-busqueda {
  flex: 1 1 280px;
  min-width: 0;
}
.filtro-select {
  flex: 0 1 220px;
  min-width: 0;
}
.filtros-acciones {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
}
.registros-panel {
  min-width: 0;
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  overflow: hidden;
}
.estado-loading-panel {
  display: grid;
  place-items: center;
  gap: var(--espacio-lg);
  padding: calc(2 * var(--espacio-xxl)) var(--espacio-xl);
  color: var(--color-texto-secundario);
}
.spinner {
  color: var(--color-primario);
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.panel-vacio {
  padding: var(--espacio-xxl);
}
.tabla-contenedor {
  overflow-x: auto;
  scrollbar-gutter: stable;
}
.tabla-moderna {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--texto-secundario);
}
/*
 * Estudiantes y Apoderados: las columnas se ajustan a su contenido y las dos últimas (Estado y Acciones) ocupan
 * solo lo que necesitan, para que no quede un hueco entre el estado y los botones.
 */
.tabla-moderna[aria-label='Estudiantes'],
.tabla-moderna[aria-label='Apoderados'] {
  min-width: 820px;
}
.tabla-moderna[aria-label='Estudiantes'] th:nth-last-child(-n + 2),
.tabla-moderna[aria-label='Apoderados'] th:nth-last-child(-n + 2) {
  width: 1%;
  white-space: nowrap;
}
.tabla-moderna th,
.tabla-moderna td {
  padding: var(--espacio-lg) var(--espacio-xl);
  border-bottom: 1px solid var(--color-borde);
  vertical-align: middle;
}
.tabla-moderna th {
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
  font-weight: 600;
  white-space: nowrap;
}
.tabla-moderna td {
  color: var(--color-texto);
}
.tabla-moderna tbody tr:last-child td {
  border-bottom: 0;
}
.fila-interactiva:hover td {
  background: var(--color-fondo);
}
.celda-persona {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  min-width: 220px;
  min-height: var(--alto-control);
}
.avatar-circulo {
  display: grid;
  place-items: center;
  width: var(--alto-control);
  height: var(--alto-control);
  flex-shrink: 0;
  border-radius: var(--radio-pildora);
  font-weight: 700;
  font-size: var(--texto-secundario);
}
.doc-bg {
  background: var(--color-primario-suave);
  color: var(--color-primario);
}
.est-bg {
  background: color-mix(in srgb, var(--color-info) 12%, transparent);
  color: var(--color-info);
}
.apod-bg {
  background: color-mix(in srgb, var(--color-exito) 12%, transparent);
  color: var(--color-exito-texto);
}
.datos-persona,
.contacto-col {
  display: grid;
  gap: var(--espacio-xs);
}
/* Cada dato de contacto en su fila y sin partirse: el correo no se separa de su emoji. */
.contacto-tel,
.contacto-mail {
  white-space: nowrap;
}
.nombre-persona,
.chip-nombre {
  font-weight: 600;
}
.correo-persona,
.direccion-persona,
.contacto-col {
  color: var(--color-texto-secundario);
  overflow-wrap: anywhere;
}
.badge-dni,
.codigo-tag {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.codigo-tag {
  font-size: var(--texto-pequeno);
  padding: var(--espacio-xs) var(--espacio-sm);
  border-radius: var(--radio);
  background: var(--color-fondo);
}
.chips-cursos {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
  min-width: 180px;
  max-width: 320px;
}
.curso-chip,
.curso-chip-mas {
  display: inline-block;
  max-width: 100%;
  padding: var(--espacio-xs) var(--espacio-sm);
  border-radius: var(--radio);
  font-size: var(--texto-pequeno);
  line-height: 1.5;
  overflow-wrap: anywhere;
  background: var(--color-primario-suave);
  color: var(--color-primario);
}
.curso-chip-mas {
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
}
.sin-cursos {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
}
.apoderados-lista,
.estudiantes-lista {
  display: grid;
  gap: var(--espacio-sm);
  min-width: 180px;
  overflow-wrap: anywhere;
}
.apoderado-chip,
.estudiante-chip {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
}
.chip-relacion {
  color: var(--color-texto-secundario);
}
.th-acciones,
.td-acciones {
  text-align: right;
  white-space: nowrap;
}
.acciones-fila {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--espacio-sm);
  min-width: 260px;
}
/* En una tabla de columnas fijas el mínimo de 260 px desborda la celda. */
.acciones-fila--ajustada {
  flex-wrap: nowrap;
  min-width: 0;
}
.acciones-fila :deep(.base-boton),
.td-acciones :deep(.base-boton) {
  font-size: var(--texto-secundario);
  padding-inline: var(--espacio-md);
}
@media (max-width: 640px) {
  .filtros-panel {
    gap: var(--espacio-lg);
    padding: var(--espacio-lg);
  }
  .filtro-busqueda,
  .filtro-select,
  .filtros-acciones {
    flex-basis: 100%;
  }
  .filtros-acciones :deep(.base-boton) {
    width: 100%;
  }
  .tab-btn {
    padding-inline: var(--espacio-sm);
    gap: var(--espacio-xs);
  }
  .tabla-moderna th,
  .tabla-moderna td {
    padding: var(--espacio-md) var(--espacio-lg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .spinner {
    animation: none;
  }
}
</style>
