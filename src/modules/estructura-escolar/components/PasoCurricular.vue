<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ArrowLeft, ArrowRight, BookOpen, Layers } from '@lucide/vue';

import FormularioAreaCurricular from '@/modules/estructura-escolar/components/FormularioAreaCurricular.vue';
import FormularioComponenteCurricular from '@/modules/estructura-escolar/components/FormularioComponenteCurricular.vue';
import ModalCompetencia from '@/modules/estructura-escolar/components/ModalCompetencia.vue';
import TablaAreasCurriculares from '@/modules/estructura-escolar/components/TablaAreasCurriculares.vue';
import TablaComponentesCurriculares from '@/modules/estructura-escolar/components/TablaComponentesCurriculares.vue';
import { useAreasCurricularesStore } from '@/modules/estructura-escolar/stores/areasCurricularesStore';
import { useComponentesCurricularesStore } from '@/modules/estructura-escolar/stores/componentesCurricularesStore';
import type {
  AreaCurricular,
  Competencia,
  CreateAreaCurricularDto,
  CreateCompetenciaDto,
  UpdateCompetenciaDto,
} from '@/modules/estructura-escolar/types/AreaCurricular';
import type {
  ComponenteCurricular,
  ComponenteCurricularFormularioDto,
} from '@/modules/estructura-escolar/types/ComponenteCurricular';
import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';

const emit = defineEmits<{ anterior: []; siguiente: [] }>();
const props = withDefaults(
  defineProps<{ anioEscolarId: string; anio: number; soloLectura?: boolean }>(),
  { soloLectura: false },
);

type PestanaCurricular = 'areas-minedu' | 'cursos-institucionales';
const pestanaActiva = ref<PestanaCurricular>('areas-minedu');

const areasStore = useAreasCurricularesStore();
const componentesStore = useComponentesCurricularesStore();
const { mensaje, detalles, tipoAlerta, manejarError, limpiarError } = useErrorApi();

// Estado para Áreas Curriculares
const areaEnEdicion = ref<AreaCurricular | null>(null);
const formularioAreaRef = ref<{ limpiar: () => void } | null>(null);
const avisoExito = ref('');

// Estado para Modal de Competencias
const modalCompetenciaAbierto = ref(false);
const areaSeleccionadaParaCompetencia = ref<AreaCurricular | null>(null);
const competenciaEnEdicion = ref<Competencia | null>(null);

// Estado para Cursos Institucionales (Componentes)
const componenteEnEdicion = ref<ComponenteCurricular | null>(null);
const formularioComponenteRef = ref<{ limpiar: () => void } | null>(null);
const guardandoComponente = ref(false);

onMounted(async () => {
  try {
    await Promise.all([
      areasStore.cargar(),
      componentesStore.cargar(props.anioEscolarId),
    ]);
  } catch (error) {
    manejarError(error);
  }
});

// --- Manejadores de Áreas Curriculares ---
async function handleGuardarArea(dto: CreateAreaCurricularDto): Promise<void> {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';

  try {
    if (areaEnEdicion.value) {
      await areasStore.actualizar(areaEnEdicion.value.id, dto);
      avisoExito.value = `Se actualizó correctamente el área curricular "${dto.nombre}".`;
      areaEnEdicion.value = null;
    } else {
      await areasStore.crear(dto);
      avisoExito.value = `Se registró exitosamente el área curricular "${dto.nombre}".`;
      formularioAreaRef.value?.limpiar();
    }
  } catch (error) {
    manejarError(error);
  }
}

function handleEditarArea(area: AreaCurricular): void {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';
  areaEnEdicion.value = area;
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // Ignorar en entornos de testing como jsdom
    }
  }
}

function handleCancelarEdicionArea(): void {
  areaEnEdicion.value = null;
}

async function handleEliminarArea(area: AreaCurricular): Promise<void> {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';

  try {
    await areasStore.eliminar(area.id);
    if (areaEnEdicion.value?.id === area.id) {
      areaEnEdicion.value = null;
    }
    avisoExito.value = `Se eliminó el área curricular "${area.nombre}" (su vigencia se cambió a falso para conservar la trazabilidad histórica).`;
  } catch (error) {
    manejarError(error);
  }
}

// --- Manejadores de Competencias ---
function handleNuevaCompetencia(area: AreaCurricular): void {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';
  areaSeleccionadaParaCompetencia.value = area;
  competenciaEnEdicion.value = null;
  modalCompetenciaAbierto.value = true;
}

function handleEditarCompetencia(payload: { area: AreaCurricular; competencia: Competencia }): void {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';
  areaSeleccionadaParaCompetencia.value = payload.area;
  competenciaEnEdicion.value = payload.competencia;
  modalCompetenciaAbierto.value = true;
}

function handleCerrarModalCompetencia(): void {
  modalCompetenciaAbierto.value = false;
  areaSeleccionadaParaCompetencia.value = null;
  competenciaEnEdicion.value = null;
}

async function handleGuardarCompetencia(payload: {
  areaCurricularId: string;
  dto: CreateCompetenciaDto | UpdateCompetenciaDto;
  id?: string;
}): Promise<void> {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';

  try {
    if (payload.id) {
      await areasStore.actualizarCompetencia(payload.id, payload.dto as UpdateCompetenciaDto);
      avisoExito.value = `Se actualizó la competencia "${payload.dto.nombre}".`;
    } else {
      await areasStore.crearCompetencia(payload.dto as CreateCompetenciaDto);
      avisoExito.value = `Se registró la nueva competencia "${payload.dto.nombre}".`;
    }
    handleCerrarModalCompetencia();
  } catch (error) {
    manejarError(error);
  }
}

async function handleEliminarCompetencia(id: string): Promise<void> {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';

  try {
    await areasStore.eliminarCompetencia(id);
    avisoExito.value = 'Se eliminó la competencia correctamente.';
  } catch (error) {
    manejarError(error);
  }
}

// --- Manejadores de Cursos Institucionales (Componentes) ---
async function handleGuardarComponente(dto: ComponenteCurricularFormularioDto): Promise<void> {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';
  guardandoComponente.value = true;

  try {
    if (componenteEnEdicion.value) {
      await componentesStore.actualizar(componenteEnEdicion.value.id, dto);
      avisoExito.value = `Se actualizó el curso "${dto.nombre}".`;
      componenteEnEdicion.value = null;
    } else {
      await componentesStore.crear(dto);
      avisoExito.value = `Se registró el curso "${dto.nombre}".`;
      formularioComponenteRef.value?.limpiar();
    }
  } catch (error) {
    manejarError(error);
  } finally {
    guardandoComponente.value = false;
  }
}

function handleEditarComponente(componente: ComponenteCurricular): void {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';
  componenteEnEdicion.value = componente;
}

function handleCancelarEdicionComponente(): void {
  componenteEnEdicion.value = null;
}

async function handleEliminarComponente(componente: ComponenteCurricular): Promise<void> {
  if (props.soloLectura) {
    return;
  }
  limpiarError();
  avisoExito.value = '';
  guardandoComponente.value = true;

  try {
    await componentesStore.eliminar(componente.id);
    if (componenteEnEdicion.value?.id === componente.id) {
      componenteEnEdicion.value = null;
    }
    avisoExito.value = `Se eliminó el curso "${componente.nombre}".`;
  } catch (error) {
    manejarError(error);
  } finally {
    guardandoComponente.value = false;
  }
}
</script>

<template>
  <section class="paso">
    <header class="paso__cabecera">
      <h2 class="paso__titulo">Paso 3: Configuración curricular</h2>
      <p class="paso__subtitulo">
        Gestión de las áreas curriculares y competencias de la malla curricular oficial del MINEDU, así como los cursos institucionales.
      </p>
    </header>

    <!-- Pestañas de navegación interna del Paso 3 -->
    <div class="tabs" role="tablist" aria-label="Secciones de configuración curricular">
      <button
        type="button"
        class="tab-btn"
        :class="{ activo: pestanaActiva === 'areas-minedu' }"
        role="tab"
        :aria-selected="pestanaActiva === 'areas-minedu'"
        @click="pestanaActiva = 'areas-minedu'"
      >
        <Layers :size="18" />
        <span>Áreas y competencias MINEDU</span>
        <span class="tab-badge">{{ areasStore.areas.length }}</span>
      </button>

      <button
        type="button"
        class="tab-btn"
        :class="{ activo: pestanaActiva === 'cursos-institucionales' }"
        role="tab"
        :aria-selected="pestanaActiva === 'cursos-institucionales'"
        @click="pestanaActiva = 'cursos-institucionales'"
      >
        <BookOpen :size="18" />
        <span>Cursos institucionales</span>
        <span class="tab-badge">{{ componentesStore.componentes.length }}</span>
      </button>
    </div>

    <!-- Mensajes y alertas del sistema -->
    <BaseAlerta v-if="mensaje" :tipo="tipoAlerta">
      {{ mensaje }}
      <ul v-if="detalles.length > 1" class="paso__detalles">
        <li v-for="detalle in detalles" :key="detalle">{{ detalle }}</li>
      </ul>
    </BaseAlerta>

    <BaseAlerta v-if="avisoExito" tipo="exito" cerrable @cerrar="avisoExito = ''">
      {{ avisoExito }}
    </BaseAlerta>

    <!-- Regla de negocio: Modo Solo Lectura si actas o año están cerrados -->
    <BaseAlerta v-if="soloLectura" tipo="info">
      Vista histórica del año {{ anio }}. Se muestran las áreas curriculares, competencias y cursos que estuvieron vigentes durante ese año. No se pueden realizar modificaciones porque las actas de este año escolar ya se encuentran cerradas.
    </BaseAlerta>

    <!-- CONTENIDO PESTAÑA 1: ÁREAS Y COMPETENCIAS MINEDU -->
    <div v-show="pestanaActiva === 'areas-minedu'" class="paso__pestana">
      <BaseLoader
        v-if="areasStore.cargando && !areasStore.areas.length"
        texto="Cargando áreas curriculares y competencias…"
        tamano="seccion"
      />

      <template v-else>
        <!-- Formulario de creación/edición de área curricular (solo cuando no es solo lectura) -->
        <FormularioAreaCurricular
          v-if="!soloLectura"
          ref="formularioAreaRef"
          :area="areaEnEdicion"
          :guardando="areasStore.guardando"
          @guardar="handleGuardarArea"
          @cancelar-edicion="handleCancelarEdicionArea"
        />

        <!-- Listado de áreas curriculares con sus competencias asignadas -->
        <TablaAreasCurriculares
          :areas="areasStore.areas"
          :ocupado="areasStore.guardando"
          :solo-lectura="soloLectura"
          @editar="handleEditarArea"
          @eliminar="handleEliminarArea"
          @crear-competencia="handleNuevaCompetencia"
          @editar-competencia="handleEditarCompetencia"
          @eliminar-competencia="handleEliminarCompetencia"
        />
      </template>
    </div>

    <!-- CONTENIDO PESTAÑA 2: CURSOS INSTITUCIONALES (COMPONENTES) -->
    <div v-show="pestanaActiva === 'cursos-institucionales'" class="paso__pestana">
      <FormularioComponenteCurricular
        v-if="!soloLectura"
        ref="formularioComponenteRef"
        :areas="areasStore.areas.length ? areasStore.areas : componentesStore.areas"
        :grados="componentesStore.grados"
        :componentes="componentesStore.componentes"
        :codigos-reservados="componentesStore.codigosReservados"
        :componente="componenteEnEdicion"
        :guardando="guardandoComponente"
        @guardar="handleGuardarComponente"
        @cancelar-edicion="handleCancelarEdicionComponente"
      />

      <section class="listado">
        <header class="listado__cabecera">
          <h3 class="listado__titulo">
            Cursos vigentes en {{ anio }}
            <span class="listado__cantidad">({{ componentesStore.componentes.length }})</span>
          </h3>
          <p class="listado__subtitulo">
            Estructura que conformará el registro de notas y actas del periodo.
          </p>
        </header>
        <TablaComponentesCurriculares
          :componentes="componentesStore.componentes"
          :ocupado="guardandoComponente"
          :solo-lectura="soloLectura"
          @editar="handleEditarComponente"
          @eliminar="handleEliminarComponente"
        />
      </section>
    </div>

    <!-- Modal para Crear / Editar Competencia de un Área Curricular -->
    <ModalCompetencia
      v-if="modalCompetenciaAbierto"
      v-model:abierto="modalCompetenciaAbierto"
      :area="areaSeleccionadaParaCompetencia"
      :competencia="competenciaEnEdicion"
      :guardando="areasStore.guardando"
      :grados="componentesStore.grados"
      @cerrar="handleCerrarModalCompetencia"
      @guardar="handleGuardarCompetencia"
    />

    <!-- Navegación del asistente -->
    <div class="acciones">
      <BaseBoton variante="texto" :icono="ArrowLeft" @click="emit('anterior')">
        Paso anterior: Periodos académicos
      </BaseBoton>
      <BaseBoton :icono="ArrowRight" posicion-icono="derecha" @click="emit('siguiente')">
        Continuar a Paso 4: Resumen y confirmación
      </BaseBoton>
    </div>
  </section>
</template>

<style scoped>
.paso {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

.paso__cabecera {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.paso__titulo {
  margin: 0;
  font-size: var(--texto-titulo);
}

.paso__subtitulo {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.paso__detalles {
  margin: var(--espacio-xs) 0 0;
  padding-left: var(--espacio-lg);
}

.paso__pestana {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
}

/* Pestañas */
.tabs {
  display: flex;
  gap: var(--espacio-md);
  border-bottom: 2px solid var(--color-borde);
  margin-bottom: var(--espacio-xs);
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-sm);
  padding: var(--espacio-md) var(--espacio-lg);
  color: var(--color-texto-secundario);
  background: transparent;
  border: 0;
  border-bottom: 3px solid transparent;
  margin-bottom: -2px;
  font: inherit;
  font-size: var(--texto-secundario);
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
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
  padding: 2px 8px;
  border-radius: var(--radio-pildora);
  background: var(--color-fondo);
  font-size: var(--texto-pequeno);
}

.tab-btn.activo .tab-badge {
  background: var(--color-primario-suave);
  color: var(--color-primario);
}

.listado {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.listado__cabecera {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.listado__titulo {
  margin: 0;
  font-size: var(--texto-subtitulo);
}

.listado__cantidad {
  color: var(--color-texto-secundario);
  font-weight: normal;
}

.listado__subtitulo {
  margin: 0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-secundario);
}

.estado {
  margin: 0;
  color: var(--color-texto-secundario);
  font-style: italic;
}

.acciones {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--espacio-md);
  padding-top: var(--espacio-md);
  border-top: 1px solid var(--color-borde);
}
</style>
