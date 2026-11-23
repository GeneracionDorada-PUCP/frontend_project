<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useRoute, useRouter } from 'vue-router';
import { GraduationCap, RefreshCw, ShieldCheck, User, UserPlus, Users } from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BasePaginacion from '@/shared/components/data/BasePaginacion.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import BasePestanas from '@/shared/components/layout/BasePestanas.vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import type { Pestana } from '@/shared/components/layout/tipos';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useRefrescoPeriodico } from '@/shared/composables/useRefrescoPeriodico';

import ListaAdministrativos from '../components/ListaAdministrativos.vue';
import ModalAsignarCursos from '../components/ModalAsignarCursos.vue';
import ModalAsignarTutoria from '../components/ModalAsignarTutoria.vue';
import { useActivoDocente } from '../composables/useActivoDocente';
import ModalDetallePersona from '../components/ModalDetallePersona.vue';
import ModalGestionarRoles from '../components/ModalGestionarRoles.vue';
import TablaApoderados from '../components/personal/TablaApoderados.vue';
import TablaDocentes from '../components/personal/TablaDocentes.vue';
import TablaEstudiantes from '../components/personal/TablaEstudiantes.vue';
import ModalIniciarMatricula from '@/modules/matricula/components/ModalIniciarMatricula.vue';
import { useMatriculaStore } from '@/modules/matricula/stores/matriculaStore';
import type {
  MatriculaIniciada,
  SituacionMatriculaEstudiante,
} from '@/modules/matricula/types/Matricula';
import { useToast } from '@/shared/composables/useToast';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import { useListasPersonasStore } from '../stores/listasPersonasStore';
import { useRolesStore } from '../stores/rolesStore';
import { filtrarPorTexto, paginar } from '../utils/busquedaPersonas';
import { formatearNombre } from '../utils/presentarPersona';
import {
  filtrarPorEstado,
  OPCIONES_FILTRO_APODERADO,
  OPCIONES_FILTRO_DOCENTE,
  OPCIONES_FILTRO_ESTUDIANTE,
  type FiltroEstado,
} from '../utils/estadoPersona';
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
const filtroEstadoDocente = ref<FiltroEstado>('todos');
const filtroEstadoEstudiante = ref<FiltroEstado>('todos');
const filtroEstadoApoderado = ref<FiltroEstado>('todos');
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

/** Cursos vigentes en el año elegido en el filtro; sin año elegido no se acota la lista de cursos del docente. */
const cursosVigentes = computed<ReadonlySet<string> | null>(() =>
  filtroAnioDocente.value ? new Set(componentesDocente.value.map((curso) => curso.id)) : null,
);

const opcionesAnioDocente = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todos los años' },
  ...aniosEscolares.value.map((a) => ({ valor: a.id, etiqueta: `Año escolar ${a.anio}` })),
]);

const opcionesComponenteDocente = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todos los cursos habilitados' },
  ...componentesDocente.value.map((c) => ({ valor: c.id, etiqueta: `${c.codigo} — ${c.nombre}` })),
]);

/** Pide los docentes con los filtros de año y curso que estén elegidos; el de estado se aplica aquí. */
function consultarDocentes(): Promise<DocenteItem[]> {
  return usuariosService.listarDocentes({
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

/**
 * Una sola carga para las cuatro pestañas: docentes, estudiantes, apoderados y administrativos salen juntos.
 * @param conIndicador sin él (al volver a la pantalla con las listas ya en memoria) la carga es en segundo plano
 */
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
      rolesStore.cargarAdministrativos(undefined, { silencioso: !conIndicador }),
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

// --- FILTRADOS ---
const docentesFiltrados = computed(() =>
  filtrarPorTexto(
    filtrarPorEstado(docentes.value, filtroEstadoDocente.value),
    busqueda.value,
    (d) => [formatearNombre(d.persona), d.persona.dni, d.codigoDocente, d.persona.correo],
  ),
);

const estudiantesFiltrados = computed(() =>
  filtrarPorTexto(
    filtrarPorEstado(estudiantes.value, filtroEstadoEstudiante.value),
    busqueda.value,
    (e) => [formatearNombre(e.persona), e.persona.dni, e.codigoEstudiante, e.persona.correo],
  ),
);

const apoderadosFiltrados = computed(() =>
  filtrarPorTexto(
    filtrarPorEstado(apoderados.value, filtroEstadoApoderado.value),
    busqueda.value,
    (a) => [formatearNombre(a.persona), a.persona.dni, a.persona.correo, a.persona.telefono],
  ),
);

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
  paginar(docentesFiltrados.value, pagina.value, tamanoPagina),
);
const estudiantesPaginados = computed(() =>
  paginar(estudiantesFiltrados.value, pagina.value, tamanoPagina),
);
const apoderadosPaginados = computed(() =>
  paginar(apoderadosFiltrados.value, pagina.value, tamanoPagina),
);
watch(
  [busqueda, filtroEstadoDocente, filtroEstadoEstudiante, filtroEstadoApoderado, tabActivo],
  () => {
    pagina.value = 1;
  },
);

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

const { cambiarActivo } = useActivoDocente();

// --- ACCIONES MODALES ---
function irARegistrarPersona(): void {
  void router.push({ name: 'admin-personal-administrativo-nuevo' });
}

function irARegistrarEstudiante(): void {
  void router.push({ name: 'admin-personal-administrativo-estudiante-nuevo' });
}

// --- MATRÍCULA DE ESTUDIANTES REGISTRADOS (admisión) ---
const matriculaStore = useMatriculaStore();
const toast = useToast();
const situacionesMatricula = ref<Record<string, SituacionMatriculaEstudiante>>({});
const estudianteAMatricular = ref<EstudianteItem | null>(null);
const mostrarIniciarMatricula = ref(false);

/** Consulta si cada estudiante de la página puede iniciar o agregar una matrícula. */
async function cargarSituacionesMatricula(): Promise<void> {
  const ids = estudiantesPaginados.value.map((e) => e.id);
  if (ids.length === 0) {
    return;
  }
  try {
    const situaciones = await matriculaStore.consultarSituacionEstudiantes(ids);
    situacionesMatricula.value = {
      ...situacionesMatricula.value,
      ...Object.fromEntries(situaciones.map((s) => [s.estudianteId, s])),
    };
  } catch {
    // Sin la situación, los botones quedan deshabilitados; el listado sigue disponible
  }
}

function abrirIniciarMatricula(estudiante: EstudianteItem): void {
  estudianteAMatricular.value = estudiante;
  mostrarIniciarMatricula.value = true;
}

function alIniciarMatricula(matricula: MatriculaIniciada): void {
  toast.exito(
    `Matrícula ${matricula.anio} iniciada en ${matricula.grado}. El apoderado ya puede completar la ficha.`,
  );
  const id = estudianteAMatricular.value?.id;
  if (id) {
    const resto = { ...situacionesMatricula.value };
    delete resto[id];
    situacionesMatricula.value = resto;
  }
  void cargarSituacionesMatricula();
}

watch(
  () =>
    tabActivo.value === 'estudiante' ? estudiantesPaginados.value.map((e) => e.id).join() : '',
  (ids) => {
    if (ids) {
      void cargarSituacionesMatricula();
    }
  },
  { immediate: true },
);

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

/** Pestaña elegida como texto para la barra de pestañas; un valor desconocido deja la de Docentes. */
const pestanaElegida = computed<string>({
  get: () => tabActivo.value,
  set: (valor) => {
    tabActivo.value = pestanaInicial(valor);
  },
});

/** Las pestañas con la cantidad de cada lista, una vez cargadas. */
const pestanas = computed<Pestana[]>(() => [
  {
    valor: 'docente',
    etiqueta: 'Docentes',
    icono: GraduationCap,
    insignia: listasCargadas.value ? docentes.value.length : undefined,
  },
  {
    valor: 'estudiante',
    etiqueta: 'Estudiantes',
    icono: User,
    insignia: listasCargadas.value ? estudiantes.value.length : undefined,
  },
  {
    valor: 'apoderado',
    etiqueta: 'Apoderados',
    icono: Users,
    insignia: listasCargadas.value ? apoderados.value.length : undefined,
  },
  {
    valor: 'administrativo',
    etiqueta: 'Administrativos',
    icono: ShieldCheck,
    insignia: rolesStore.resumen ? administrativos.value.length : undefined,
  },
]);
</script>

<template>
  <section class="personal-admin-view">
    <!-- Encabezado Principal -->
    <PageHeader
      titulo="Personal Administrativo y Comunidad"
      subtitulo="Gestión centralizada de docentes, estudiantes y apoderados de la institución educativa."
    >
      <template #acciones>
        <BaseBoton variante="secundario" :icono="GraduationCap" @click="irARegistrarEstudiante">
          Registrar estudiante
        </BaseBoton>
        <BaseBoton variante="primario" @click="irARegistrarPersona" :icono="UserPlus">
          Registrar persona
        </BaseBoton>
      </template>
    </PageHeader>

    <!-- Pestañas de Navegación por Tipo de Persona -->
    <BasePestanas v-model="pestanaElegida" :pestanas="pestanas" etiqueta="Tipos de personal" />

    <!-- La pestaña Administrativos trae su propio filtro, tabla y ventanas; la búsqueda es la de las demás pestañas -->
    <ListaAdministrativos
      v-if="!enPestanaDePersonas"
      v-model:busqueda="busqueda"
      :cargando="cargando"
      @actualizar="actualizar"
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
          <div v-else-if="tabActivo === 'estudiante'" class="filtro-select">
            <BaseSelect
              v-model="filtroEstadoEstudiante"
              etiqueta="Estado"
              :opciones="OPCIONES_FILTRO_ESTUDIANTE"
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
      <BaseLoader v-if="cargando" texto="Cargando información del personal..." />

      <!-- CONTENIDO: TAB DOCENTES -->
      <TablaDocentes
        v-else-if="tabActivo === 'docente'"
        :docentes="docentesPaginados"
        :total="docentesFiltrados.length"
        :hay-filtros="
          Boolean(
            busqueda ||
            filtroEstadoDocente !== 'todos' ||
            filtroAnioDocente ||
            filtroComponenteDocente,
          )
        "
        :cursos-vigentes="cursosVigentes"
        @ver-ficha="abrirDetalle"
        @accion="alElegirAccionDocente"
        @bloqueo-cambiado="recargarLista('docente')"
      />

      <!-- CONTENIDO: TAB ESTUDIANTES -->
      <TablaEstudiantes
        v-else-if="tabActivo === 'estudiante'"
        :estudiantes="estudiantesPaginados"
        :total="estudiantesFiltrados.length"
        :hay-filtros="Boolean(busqueda || filtroEstadoEstudiante !== 'todos')"
        :situaciones="situacionesMatricula"
        @ver-ficha="abrirDetalle"
        @iniciar-matricula="abrirIniciarMatricula"
      />
      <ModalIniciarMatricula
        v-if="estudianteAMatricular"
        v-model="mostrarIniciarMatricula"
        :estudiante-id="estudianteAMatricular.id"
        :nombre-estudiante="formatearNombre(estudianteAMatricular.persona)"
        :situacion="situacionesMatricula[estudianteAMatricular.id]"
        @iniciada="alIniciarMatricula"
      />

      <!-- CONTENIDO: TAB APODERADOS -->
      <TablaApoderados
        v-else-if="tabActivo === 'apoderado'"
        :apoderados="apoderadosPaginados"
        :total="apoderadosFiltrados.length"
        :hay-filtros="Boolean(busqueda || filtroEstadoApoderado !== 'todos')"
        @ver-ficha="abrirDetalle"
        @accion="alElegirAccion"
        @bloqueo-cambiado="recargarLista('apoderado')"
      />

      <footer v-if="!cargando" class="registros-panel__pie">
        <BasePaginacion
          v-model:pagina="pagina"
          :total="conteoFiltrado"
          :tamano-pagina="tamanoPagina"
          :etiqueta="`Paginación de ${tabActivo === 'docente' ? 'docentes' : tabActivo === 'estudiante' ? 'estudiantes' : 'apoderados'}`"
        />
      </footer>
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
.filtros-panel {
  display: grid;
  gap: var(--espacio-xl);
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
}
.filtros-bloques {
  grid-template-columns: minmax(0, 1fr);
  gap: var(--espacio-lg);
  background: transparent;
  border: 0;
  padding: 0;
  box-shadow: none;
}
.filtros-card {
  min-width: 0;
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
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
  color: var(--color-error);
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
  border: none;
  border-radius: var(--radio-md);
  box-shadow: var(--sombra-sm);
  overflow: hidden;
}
.registros-panel__pie {
  padding: var(--espaciado-lg) var(--espacio-xl);
  border-top: 1px solid var(--color-borde-suave);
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
}
</style>
