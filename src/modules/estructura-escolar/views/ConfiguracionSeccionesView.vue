<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { ChevronDown, ChevronRight, Layers, Pencil, Plus, RefreshCw } from '@lucide/vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseEstadoVacio from '@/shared/components/feedback/BaseEstadoVacio.vue';
import type { OpcionSelect, ValorSelect } from '@/shared/components/forms/tipos';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usePermisos } from '@/shared/composables/usePermisos';
import { usuariosService } from '@/modules/usuarios/services/usuariosService';
import type { DocenteItem } from '@/modules/usuarios/types/usuarios';
import FormularioSeccion from '../components/FormularioSeccion.vue';
import { useEspaciosStore } from '../stores/espaciosStore';
import { useSeccionesStore } from '../stores/seccionesStore';
import type { EditarSeccionDto, SeccionGradoAnio } from '../types/EstructuraEscolar';
import {
  nombreTutor,
  seccionesConTutorInactivo,
  seccionesSinAulaBase,
  textoAvisoAulaBase,
  textoAvisoTutorInactivo,
  type FormularioSeccion as DatosFormulario,
} from '../utils/secciones';

const route = useRoute();
const router = useRouter();
const store = useSeccionesStore();
const puedeGestionar = usePermisos(['Director']);
const errorConsulta = useErrorApi();
const errorGuardado = useErrorApi();
const errorDocentes = useErrorApi();
const catalogosListos = ref(false);
const errorAnio = ref('');
const exito = ref('');
const expandidos = ref(new Set<string>());
const formularioAbierto = ref(false);
const seccionEdicion = ref<SeccionGradoAnio | null>(null);
const gradoInicialId = ref('');
const docentes = ref<DocenteItem[]>([]);
const espaciosStore = useEspaciosStore();
const errorEspacios = useErrorApi();
const cargandoEspacios = ref(false);
const cargandoDocentes = ref(false);
let consultaDocentes = 0;

const cargando = computed(() => store.cargandoCatalogos || store.cargandoSecciones);
/** Tutores con el perfil de docente inactivo: conservan su tutoría hasta que se cambie a mano. */
const conTutorInactivo = computed(() => seccionesConTutorInactivo(store.secciones));
const sinAulaBase = computed(() => seccionesSinAulaBase(store.secciones));
const opcionesAnio = computed<OpcionSelect[]>(() =>
  store.anios.map((a) => ({
    valor: a.id,
    etiqueta: String(a.anio),
    insignia: {
      estado:
        a.activo === 'ACTIVO' ? 'activo' : a.activo === 'POR_ABRIR' ? 'pendiente' : 'inactivo',
      etiqueta: a.activo,
    },
  })),
);
const puedeAgregar = computed(
  () =>
    puedeGestionar.value &&
    store.listadoDisponible &&
    !cargando.value &&
    !store.guardando &&
    store.grados.some((g) => g.vigente),
);
const badgeAnio = computed(() =>
  store.anioSeleccionado?.activo === 'ACTIVO'
    ? 'activo'
    : store.anioSeleccionado?.activo === 'POR_ABRIR'
      ? 'pendiente'
      : 'inactivo',
);

function mostrarError(uso: ReturnType<typeof useErrorApi>, error: unknown): void {
  uso.manejarError(error);
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 401) {
      uso.mensaje.value = 'Su sesión no es válida. Inicie sesión nuevamente.';
    }
    if (error.response?.status === 403) {
      uso.mensaje.value = 'No tiene permisos para configurar las secciones.';
    }
    if (error.response?.status === 404) {
      uso.mensaje.value =
        'No se encontró el año, grado, sección o docente solicitado. Actualice la información.';
    }
  }
}
async function cargarCatalogos(): Promise<void> {
  if (!puedeGestionar.value) {
    return;
  }
  catalogosListos.value = false;
  errorConsulta.limpiarError();
  try {
    await store.cargarCatalogos();
    catalogosListos.value = true;
  } catch (error) {
    mostrarError(errorConsulta, error);
  }
}
onMounted(cargarCatalogos);

watch([() => route.query.anio, catalogosListos], async ([solicitado, listo]) => {
  if (!listo || !puedeGestionar.value) {
    return;
  }
  if (solicitado === undefined) {
    const conservado = store.anios.find((a) => a.id === store.anioSeleccionadoId);
    const elegido =
      conservado ??
      store.anios.find((a) => a.activo === 'ACTIVO') ??
      store.anios.find((a) => a.activo === 'POR_ABRIR') ??
      store.anios[0];
    if (elegido) {
      await router.replace({ query: { ...route.query, anio: elegido.id } });
    } else {
      await store.seleccionarAnio(null);
    }
    return;
  }
  formularioAbierto.value = false;
  exito.value = '';
  errorConsulta.limpiarError();
  errorAnio.value = '';
  if (solicitado !== store.anioSeleccionadoId) {
    expandidos.value = new Set();
  }
  if (typeof solicitado !== 'string' || !store.anios.some((a) => a.id === solicitado)) {
    await store.seleccionarAnio(null);
    errorAnio.value =
      'El año escolar solicitado no está disponible. Seleccione un año de la lista.';
    return;
  }
  try {
    await store.seleccionarAnio(solicitado);
  } catch (error) {
    if (store.anioSeleccionadoId === solicitado) {
      mostrarError(errorConsulta, error);
    }
  }
});

onBeforeRouteLeave(() => !store.guardando);
onBeforeRouteUpdate(() => !store.guardando);
function elegirAnio(valor: ValorSelect): void {
  if (store.guardando || typeof valor !== 'string' || valor === store.anioSeleccionadoId) {
    return;
  }
  void router.replace({ query: { ...route.query, anio: valor } });
}
async function actualizar(): Promise<void> {
  if (cargando.value || store.guardando) {
    return;
  }
  // Revalida también años y grados: la base es compartida y su catálogo puede haber cambiado.
  await cargarCatalogos();
}
function alternarGrado(id: string): void {
  const nuevos = new Set(expandidos.value);
  if (nuevos.has(id)) {
    nuevos.delete(id);
  } else {
    nuevos.add(id);
  }
  expandidos.value = nuevos;
}
/** Trae los espacios para el selector de aula base; si no llegan, la sección se puede guardar sin aula. */
async function cargarEspacios(): Promise<void> {
  cargandoEspacios.value = true;
  errorEspacios.limpiarError();
  try {
    await (espaciosStore.cargada
      ? espaciosStore.actualizar({ silencioso: true })
      : espaciosStore.inicializar());
  } catch {
    if (!espaciosStore.cargada) {
      errorEspacios.manejarError(new Error('No se pudieron cargar los espacios.'));
    }
  } finally {
    cargandoEspacios.value = false;
  }
}

async function cargarDocentes(): Promise<void> {
  const vigente = ++consultaDocentes;
  cargandoDocentes.value = true;
  errorDocentes.limpiarError();
  try {
    const lista = await usuariosService.listarDocentes({ activo: true });
    if (vigente === consultaDocentes) {
      docentes.value = lista;
    }
  } catch (error) {
    if (vigente === consultaDocentes) {
      mostrarError(errorDocentes, error);
    }
  } finally {
    if (vigente === consultaDocentes) {
      cargandoDocentes.value = false;
    }
  }
}
function abrirFormulario(seccion: SeccionGradoAnio | null = null, gradoId = ''): void {
  if (!puedeGestionar.value || !store.listadoDisponible || cargando.value || store.guardando) {
    return;
  }
  if (!seccion && !puedeAgregar.value) {
    return;
  }
  seccionEdicion.value = seccion;
  gradoInicialId.value = gradoId;
  errorGuardado.limpiarError();
  exito.value = '';
  formularioAbierto.value = true;
  void cargarDocentes();
  void cargarEspacios();
}
async function guardar(datos: DatosFormulario): Promise<void> {
  const anio = store.anioSeleccionado;
  if (!puedeGestionar.value || !anio || !formularioAbierto.value || store.guardando) {
    return;
  }
  errorGuardado.limpiarError();
  try {
    const actual = seccionEdicion.value;
    let guardada: SeccionGradoAnio | null;
    if (actual) {
      const cambios: EditarSeccionDto = { nombre: datos.nombre, aforo: Number(datos.aforo) };
      if (datos.tutorDocenteId !== (actual.tutorDocenteId ?? '')) {
        cambios.tutorDocenteId = datos.tutorDocenteId || null;
      }
      if ((datos.espacioId ?? '') !== (actual.espacioId ?? '')) {
        cambios.espacioId = datos.espacioId || null;
      }
      guardada = await store.editar(actual.id, cambios);
    } else {
      guardada = await store.crear({
        nombre: datos.nombre,
        aforo: Number(datos.aforo),
        gradoId: datos.gradoId,
        anioEscolarId: anio.id,
        tutorDocenteId: datos.tutorDocenteId || null,
        ...(datos.espacioId ? { espacioId: datos.espacioId } : {}),
      });
    }
    if (!guardada) {
      return;
    }
    formularioAbierto.value = false;
    expandidos.value.add(guardada.gradoId);
    exito.value = `Sección ${guardada.nombre} guardada para el año escolar ${anio.anio}.`;
  } catch (error) {
    mostrarError(errorGuardado, error);
  }
}
</script>

<template>
  <section class="secciones-configuracion">
    <PageHeader
      titulo="Configuración de secciones"
      subtitulo="Administra las secciones, sus aforos y tutorías por grado y año escolar."
    />
    <BaseAlerta v-if="!puedeGestionar" tipo="advertencia"
      >Esta configuración está disponible para el Director.</BaseAlerta
    >
    <template v-else>
      <div class="secciones-controles">
        <BaseSelect
          :model-value="store.anioSeleccionadoId"
          :opciones="opcionesAnio"
          etiqueta="Año escolar"
          :cargando="store.cargandoCatalogos"
          :deshabilitado="store.guardando"
          @update:model-value="elegirAnio"
        />
        <div v-if="store.anioSeleccionado" class="secciones-contexto">
          <strong>Año {{ store.anioSeleccionado.anio }}</strong>
          <BaseBadgeEstado :estado="badgeAnio" :etiqueta="store.anioSeleccionado.activo" />
          <span v-if="store.anioSeleccionado.numPeriodos">{{
            store.anioSeleccionado.numPeriodos
          }}</span>
        </div>
        <div class="secciones-acciones">
          <BaseBoton
            variante="secundario"
            :icono="RefreshCw"
            :cargando="cargando"
            :deshabilitado="store.guardando"
            @click="actualizar"
            >Actualizar</BaseBoton
          >
          <BaseBoton :icono="Plus" :deshabilitado="!puedeAgregar" @click="abrirFormulario()"
            >Agregar sección</BaseBoton
          >
        </div>
      </div>
      <BaseAlerta v-if="errorAnio" tipo="advertencia">{{ errorAnio }}</BaseAlerta>
      <BaseAlerta v-if="errorConsulta.mensaje.value" :tipo="errorConsulta.tipoAlerta.value">
        {{ errorConsulta.mensaje.value }}
        <BaseBoton variante="secundario" :deshabilitado="cargando" @click="actualizar"
          >Reintentar</BaseBoton
        >
      </BaseAlerta>
      <BaseAlerta v-if="exito" tipo="exito" cerrable @cerrar="exito = ''">{{ exito }}</BaseAlerta>
      <div class="secciones-indicadores" aria-label="Resumen del año escolar">
        <div>
          <span>Grados disponibles</span
          ><strong>{{
            catalogosListos ? store.grados.filter((g) => g.vigente).length : '—'
          }}</strong>
        </div>
        <div>
          <span>Total de secciones</span
          ><strong>{{ store.listadoDisponible ? store.secciones.length : '—' }}</strong>
        </div>
        <div>
          <span>Capacidad total</span
          ><strong>{{ store.listadoDisponible ? store.totalCapacidad : '—' }}</strong>
        </div>
      </div>
      <p v-if="cargando" role="status" class="secciones-cargando">Cargando estructura escolar…</p>
      <BaseEstadoVacio
        v-else-if="catalogosListos && !store.anios.length"
        mensaje="No hay años escolares registrados"
        descripcion="Registre el año escolar antes de configurar sus secciones."
      />
      <template v-else-if="store.listadoDisponible">
        <BaseAlerta v-if="conTutorInactivo.length" tipo="advertencia">{{
          textoAvisoTutorInactivo(conTutorInactivo)
        }}</BaseAlerta>
        <BaseAlerta v-if="sinAulaBase.length" tipo="advertencia">{{
          textoAvisoAulaBase(sinAulaBase)
        }}</BaseAlerta>
        <BaseAlerta v-if="!store.secciones.length" tipo="info"
          >Este año todavía no tiene secciones. Agregue la primera desde el grado
          correspondiente.</BaseAlerta
        >
        <BaseEstadoVacio
          v-if="!store.grupos.length"
          :icono="Layers"
          mensaje="No hay grados disponibles"
          descripcion="Revise el catálogo de grados antes de agregar secciones."
        />
        <div v-else class="secciones-tabla-contenedor">
          <table class="secciones-tabla" aria-label="Grados y secciones del año escolar">
            <thead>
              <tr>
                <th scope="col">Grado</th>
                <th scope="col">Secciones asignadas</th>
                <th scope="col">Capacidad total</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody v-for="grupo in store.grupos" :key="grupo.grado.id">
              <tr>
                <th scope="row">
                  <button
                    class="grado-desplegar"
                    type="button"
                    :aria-expanded="expandidos.has(grupo.grado.id)"
                    :aria-label="`Ver secciones de ${grupo.grado.nombre}`"
                    @click="alternarGrado(grupo.grado.id)"
                  >
                    <component
                      :is="expandidos.has(grupo.grado.id) ? ChevronDown : ChevronRight"
                      :size="18"
                      aria-hidden="true"
                    />{{ grupo.grado.nombre }}
                  </button>
                </th>
                <td>
                  <div class="secciones-etiquetas">
                    <span v-for="seccion in grupo.secciones" :key="seccion.id">{{
                      seccion.nombre
                    }}</span
                    ><span v-if="!grupo.secciones.length" class="secciones-sin-datos"
                      >Sin secciones</span
                    >
                  </div>
                </td>
                <td>{{ grupo.capacidad }} estudiantes</td>
                <td>
                  <BaseBoton
                    variante="secundario"
                    :icono="Plus"
                    :deshabilitado="!puedeAgregar || !grupo.grado.vigente"
                    :aria-label="`Agregar sección a ${grupo.grado.nombre}`"
                    @click="abrirFormulario(null, grupo.grado.id)"
                    >Agregar sección</BaseBoton
                  >
                </td>
              </tr>
              <tr v-if="expandidos.has(grupo.grado.id)">
                <td colspan="4" class="secciones-desplegadas">
                  <table
                    v-if="grupo.secciones.length"
                    class="secciones-detalle"
                    :aria-label="`Secciones de ${grupo.grado.nombre}`"
                  >
                    <thead>
                      <tr>
                        <th scope="col">Sección</th>
                        <th scope="col">Aforo</th>
                        <th scope="col">Tutor asignado</th>
                        <th scope="col">Aula base</th>
                        <th scope="col">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="seccion in grupo.secciones"
                        :key="seccion.id"
                        :data-seccion-id="seccion.id"
                      >
                        <th scope="row">{{ seccion.nombre }}</th>
                        <td>{{ seccion.aforo }}</td>
                        <td>
                          {{ nombreTutor(seccion) }}
                          <BaseBadgeEstado
                            v-if="seccion.docente?.activo === false"
                            estado="inactivo"
                            etiqueta="Inactivo"
                            class="seccion-tutor-inactivo"
                          />
                        </td>
                        <td>{{ seccion.espacio?.nombre ?? 'Sin aula base' }}</td>
                        <td>
                          <BaseBoton
                            variante="secundario"
                            :icono="Pencil"
                            :deshabilitado="store.guardando"
                            :aria-label="`Editar sección ${seccion.nombre} de ${grupo.grado.nombre}`"
                            @click="abrirFormulario(seccion)"
                            >Editar sección</BaseBoton
                          >
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p v-else class="secciones-sin-datos">
                    No hay secciones en este grado para el año seleccionado.
                  </p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <p class="secciones-ayuda">
        Estas secciones estarán disponibles en Matrícula y Horarios. La tutoría y la asignación de
        docentes a cursos se gestionan como relaciones distintas.
      </p>
      <FormularioSeccion
        v-if="formularioAbierto && store.anioSeleccionado"
        :anio="store.anioSeleccionado"
        :grados="store.grados"
        :secciones="store.secciones"
        :docentes="docentes"
        :espacios="espaciosStore.espacios"
        :seccion="seccionEdicion"
        :grado-inicial-id="gradoInicialId"
        :guardando="store.guardando"
        :cargando-docentes="cargandoDocentes"
        :error-docentes="errorDocentes.mensaje.value"
        :cargando-espacios="cargandoEspacios"
        :error-espacios="errorEspacios.mensaje.value"
        :mensaje-error="errorGuardado.mensaje.value"
        @cerrar="formularioAbierto = false"
        @guardar="guardar"
        @recargar-docentes="cargarDocentes"
      />
    </template>
  </section>
</template>

<style scoped>
.secciones-configuracion {
  display: grid;
  gap: var(--espacio-xxl);
  min-width: 0;
}
.secciones-configuracion :deep(.page-header) {
  margin-bottom: 0;
}
.secciones-controles {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--espacio-xl);
  padding: var(--espacio-xl);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}
.secciones-controles > :first-child {
  min-width: 180px;
}
.secciones-contexto,
.secciones-acciones {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-md);
}
.secciones-contexto {
  min-height: var(--alto-control);
  flex: 1;
}
.secciones-contexto > span:last-child {
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
.secciones-indicadores {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--espacio-lg);
}
.secciones-indicadores > div {
  display: grid;
  gap: var(--espacio-sm);
  padding: var(--espacio-xl);
  border: 1px solid var(--color-borde);
  background: var(--color-superficie);
  border-radius: var(--radio-modal);
}
.secciones-indicadores span,
.secciones-ayuda,
.secciones-sin-datos,
.secciones-cargando {
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}
.secciones-indicadores strong {
  font-size: var(--texto-titulo);
  font-variant-numeric: tabular-nums;
}
.secciones-tabla-contenedor {
  min-width: 0;
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
  background: var(--color-superficie);
}
.secciones-tabla,
.secciones-detalle {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: var(--texto-secundario);
}
.secciones-tabla th,
.secciones-tabla td {
  padding: var(--espacio-lg);
  border-bottom: 1px solid var(--color-borde);
}
.secciones-tabla thead {
  background: var(--color-fondo);
  color: var(--color-texto-secundario);
}
.secciones-tabla > tbody:last-child > tr:last-child > * {
  border-bottom: 0;
}
.grado-desplegar {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  min-height: var(--alto-control);
  padding: var(--espacio-xs);
  font: inherit;
  font-weight: 600;
  color: var(--color-primario);
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.grado-desplegar svg {
  flex-shrink: 0;
}
.grado-desplegar:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}
.secciones-etiquetas {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-sm);
}
.secciones-etiquetas span:not(.secciones-sin-datos) {
  padding: var(--espacio-xs) var(--espacio-md);
  border-radius: var(--radio);
  background: var(--color-primario-suave);
  color: var(--color-primario);
  overflow-wrap: anywhere;
}
.secciones-desplegadas {
  background: var(--color-fondo);
}
.secciones-detalle {
  min-width: 550px;
  background: var(--color-superficie);
}
.secciones-detalle th,
.secciones-detalle td {
  padding: var(--espacio-md);
}
.secciones-configuracion :deep(.base-alerta .base-boton) {
  margin-left: var(--espacio-md);
}
@media (max-width: 640px) {
  .secciones-indicadores {
    grid-template-columns: minmax(0, 1fr);
  }
  .secciones-controles {
    padding: var(--espacio-lg);
    align-items: stretch;
  }
  .secciones-controles > :first-child,
  .secciones-contexto,
  .secciones-acciones {
    flex-basis: 100%;
    min-width: 0;
  }
  .secciones-acciones :deep(.base-boton) {
    flex: 1 1 100%;
  }
  .secciones-tabla {
    min-width: 650px;
  }
}
</style>
