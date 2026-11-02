<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  BookOpen,
  GraduationCap,
  LoaderCircle,
  Save,
  Search,
} from '@lucide/vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { usuariosService } from '../services/usuariosService';
import type {
  AnioEscolarItem,
  ComponenteCurricularItem,
  DocenteItem,
} from '../types/usuarios';
import type { OpcionSelect } from '@/shared/components/forms/tipos';

const props = defineProps<{
  abierto: boolean;
  docente: DocenteItem | null;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  guardado: [docente: DocenteItem];
}>();

const modelAbierto = computed({
  get: () => props.abierto,
  set: (val) => emit('update:abierto', val),
});

const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();

const cursos = ref<ComponenteCurricularItem[]>([]);
const anios = ref<AnioEscolarItem[]>([]);
const anioSeleccionadoId = ref('');
const seleccionadosIds = ref<string[]>([]);
const busqueda = ref('');
const areaSeleccionada = ref('');
const cargando = ref(false);
const guardando = ref(false);

const nombreCompleto = computed(() => {
  if (!props.docente) return '';
  const { nombres, apellidoPaterno, apellidoMaterno } = props.docente.persona;
  return `${nombres} ${apellidoPaterno} ${apellidoMaterno || ''}`.trim();
});

const cursosFiltrados = computed(() => {
  const query = busqueda.value.toLowerCase().trim();
  return cursos.value.filter((c) => {
    if (areaSeleccionada.value && c.areaCurricular?.id !== areaSeleccionada.value) return false;
    if (!query) return true;
    return (
      c.nombre.toLowerCase().includes(query) ||
      c.codigo.toLowerCase().includes(query) ||
      Boolean(c.areaCurricular?.nombre?.toLowerCase().includes(query))
    );
  });
});

const opcionesAnio = computed<OpcionSelect[]>(() =>
  anios.value.map((a) => ({ valor: a.id, etiqueta: `Año escolar ${a.anio}` })),
);

const opcionesArea = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todas las áreas' },
  ...Array.from(
    new Map(
      cursos.value
        .filter((c) => c.areaCurricular)
        .map((c) => [c.areaCurricular!.id, c.areaCurricular!.nombre]),
    ),
  ).map(([valor, etiqueta]) => ({ valor, etiqueta })),
]);

async function cargarAnios(): Promise<void> {
  const data = await usuariosService.listarAniosEscolares();
  anios.value = data;
  const activo = data.find((a) => a.activo === 'ACTIVO') ?? data[0];
  if (activo) anioSeleccionadoId.value = activo.id;
}

async function cargarCursos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    const data = anioSeleccionadoId.value
      ? await usuariosService.listarCursosPorAnio(anioSeleccionadoId.value)
      : await usuariosService.listarCursos();
    cursos.value = data;
  } catch (err) {
    manejarError(err);
  } finally {
    cargando.value = false;
  }
}

function inicializarSeleccion(): void {
  if (
    props.docente?.componentesCurriculares &&
    props.docente.componentesCurriculares.length > 0
  ) {
    seleccionadosIds.value = props.docente.componentesCurriculares.map((c) => c.id);
  } else if (
    props.docente?.docente_componente &&
    props.docente.docente_componente.length > 0
  ) {
    seleccionadosIds.value = props.docente.docente_componente.map(
      (dc) => dc.componente_curricular_id,
    );
  } else {
    seleccionadosIds.value = [];
  }
  busqueda.value = '';
}

watch(
  () => props.abierto,
  async (abierto) => {
    if (abierto) {
      limpiarError();
      inicializarSeleccion();
      if (anios.value.length === 0) await cargarAnios();
      await cargarCursos();
    }
  },
  { immediate: true },
);

watch(anioSeleccionadoId, async (nuevo, anterior) => {
  if (props.abierto && nuevo && nuevo !== anterior) await cargarCursos();
});

function toggleCurso(id: string): void {
  const index = seleccionadosIds.value.indexOf(id);
  if (index >= 0) {
    seleccionadosIds.value.splice(index, 1);
  } else {
    seleccionadosIds.value.push(id);
  }
}

function seleccionarTodos(): void {
  seleccionadosIds.value = [
    ...new Set([...seleccionadosIds.value, ...cursosFiltrados.value.map((c) => c.id)]),
  ];
}

function deseleccionarTodos(): void {
  const visibles = new Set(cursosFiltrados.value.map((c) => c.id));
  seleccionadosIds.value = seleccionadosIds.value.filter((id) => !visibles.has(id));
}

async function guardar(): Promise<void> {
  if (!props.docente) return;
  guardando.value = true;
  limpiarError();

  try {
    const docenteActualizado = await usuariosService.actualizarDocente(
      props.docente.id,
      {
        componentesCurricularesIds: seleccionadosIds.value,
      },
    );
    emit('guardado', docenteActualizado);
    modelAbierto.value = false;
  } catch (err) {
    manejarError(err);
  } finally {
    guardando.value = false;
  }
}
</script>

<template>
  <BaseModal
    v-model="modelAbierto"
    :titulo="`Cursos que puede enseñar: ${nombreCompleto || 'Docente'}`"
  >
    <div class="asignar-cursos-contenido">
      <BaseAlerta
        v-if="mensaje"
        :tipo="tipoAlerta"
        :mensaje="mensaje"
        descartable
        @descartar="limpiarError"
      />

      <!-- Subheader con datos del docente -->
      <div v-if="docente" class="docente-banner">
        <div class="docente-avatar">
          <GraduationCap :size="24" />
        </div>
        <div class="docente-info">
          <h4 class="docente-nombre">{{ nombreCompleto }}</h4>
          <div class="docente-meta">
            <span class="meta-tag">
              Código: <strong>{{ docente.codigoDocente }}</strong>
            </span>
            <span class="meta-tag">
              DNI: <strong>{{ docente.persona.dni }}</strong>
            </span>
            <span
              class="meta-badge"
              :class="docente.activo ? 'badge-activo' : 'badge-inactivo'"
            >
              {{ docente.activo ? 'Activo' : 'Inactivo' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Barra de herramientas: Búsqueda y acciones rápidas -->
      <div class="toolbar">
        <BaseSelect
          v-if="opcionesAnio.length"
          v-model="anioSeleccionadoId"
          etiqueta="Año escolar"
          :opciones="opcionesAnio"
          :deshabilitado="cargando || guardando"
        />
        <div class="search-box">
          <BaseInput
            v-model="busqueda"
            etiqueta=""
            placeholder="Buscar curso por nombre, código o área..."
          >
            <template #icono-izquierda>
              <Search :size="18" class="icon-muted" />
            </template>
          </BaseInput>
        </div>

        <BaseSelect
          v-if="opcionesArea.length > 1"
          v-model="areaSeleccionada"
          etiqueta="Área curricular"
          :opciones="opcionesArea"
          :deshabilitado="cargando || guardando"
        />

        <div class="acciones-rapidas">
          <button
            type="button"
            class="btn-link"
            :disabled="cargando || guardando"
            @click="seleccionarTodos"
          >
            Seleccionar visibles
          </button>
          <span class="separador">|</span>
          <button
            type="button"
            class="btn-link"
            :disabled="cargando || guardando"
            @click="deseleccionarTodos"
          >
            Deseleccionar visibles
          </button>
        </div>
      </div>

      <!-- Contador de selección -->
      <div class="contador-badge">
        <BookOpen :size="16" />
        <span>
          <strong>{{ seleccionadosIds.length }}</strong>
          {{ seleccionadosIds.length }} cursos seleccionados · {{ cursosFiltrados.length }} visibles
        </span>
      </div>

      <!-- Estado de carga -->
      <div v-if="cargando" class="estado-loading">
        <LoaderCircle class="spinner" :size="32" />
        <p>Cargando catálogo curricular...</p>
      </div>

      <!-- Lista compacta: las acciones se limitan a los resultados visibles. -->
      <div v-else-if="cursosFiltrados.length > 0" class="cursos-grid">
        <label
          v-for="curso in cursosFiltrados"
          :key="curso.id"
          class="curso-card"
          :class="{ seleccionado: seleccionadosIds.includes(curso.id) }"
        >
          <input
            type="checkbox"
            :checked="seleccionadosIds.includes(curso.id)"
            :aria-label="`Habilitar ${curso.codigo} ${curso.nombre}`"
            @change="toggleCurso(curso.id)"
          />
          <div class="curso-cuerpo">
            <div class="curso-codigo-tag">{{ curso.codigo }}</div>
            <div class="curso-titulo">{{ curso.nombre }}</div>
            <div class="curso-detalles">
              <span v-if="curso.areaCurricular" class="curso-area">
                {{ curso.areaCurricular.nombre }}
              </span>
              <span v-if="curso.horasSemanas" class="curso-horas">
                {{ curso.horasSemanas }}h / sem.
              </span>
            </div>
          </div>
        </label>
      </div>

      <!-- Vacío si la búsqueda no arroja resultados -->
      <div v-else class="estado-vacio">
        <p>No se encontraron cursos que coincidan con "{{ busqueda }}".</p>
      </div>
    </div>

    <template #pie>
      <div class="modal-footer-acciones">
        <BaseBoton
          variante="cancelar"
          :deshabilitado="guardando"
          @click="modelAbierto = false"
        >
          Cancelar
        </BaseBoton>
        <BaseBoton
          variante="primario"
          :cargando="guardando"
          :deshabilitado="cargando"
          @click="guardar"
        >
          <template #icono-izquierda>
            <Save :size="18" />
          </template>
          Guardar Asignaciones
        </BaseBoton>
      </div>
    </template>
  </BaseModal>
</template>

<style scoped>
.asignar-cursos-contenido {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding-right: var(--espacio-xs);
}

.docente-banner {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  background: rgba(30, 64, 175, 0.05);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-modal);
}

.docente-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: var(--color-primario);
  color: #ffffff;
  border-radius: var(--radio);
  flex-shrink: 0;
}

.docente-info {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
}

.docente-nombre {
  margin: 0;
  font-size: var(--texto-normal);
  font-weight: 600;
  color: var(--color-texto);
}

.docente-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-sm);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.meta-badge {
  padding: 2px 8px;
  border-radius: var(--radio-pildora);
  font-size: 11px;
  font-weight: 600;
}

.badge-activo {
  background: rgba(34, 197, 94, 0.15);
  color: #15803d;
}

.badge-inactivo {
  background: rgba(239, 68, 68, 0.15);
  color: #b91c1c;
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-2);
  min-width: 0;
}

@media (min-width: 640px) {
  .toolbar {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.search-box {
  flex: 1;
}

.acciones-rapidas {
  display: flex;
  align-items: center;
  gap: var(--espacio-2);
}

.btn-link {
  background: none;
  border: none;
  color: var(--color-primario);
  font-size: var(--fuente-tamano-xs);
  font-weight: 500;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
  transition: opacity 0.15s ease;
}

.btn-link:hover:not(:disabled) {
  opacity: 0.8;
}

.btn-link:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.separador {
  color: var(--color-borde);
  font-size: var(--fuente-tamano-xs);
}

.contador-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-2);
  padding: var(--espacio-2) var(--espacio-3);
  background: rgba(37, 99, 235, 0.05);
  border: 1px solid rgba(37, 99, 235, 0.15);
  border-radius: var(--radio);
  font-size: var(--fuente-tamano-xs);
  color: var(--color-primario);
  width: fit-content;
}

.estado-loading,
.estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-8) var(--espacio-4);
  color: var(--color-texto-secundario);
  text-align: center;
  gap: var(--espacio-2);
}

.spinner {
  animation: spin 1s linear infinite;
  color: var(--color-primario);
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.cursos-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--espacio-2);
}

@media (min-width: 980px) {
  .cursos-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.curso-card {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-3);
  padding: var(--espacio-3);
  background: var(--color-superficie);
  border: 1.5px solid var(--color-borde);
  border-radius: var(--radio-lg);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;
  font-family: inherit;
  cursor: pointer;
}

.curso-card input[type='checkbox'] {
  width: 1.1rem;
  height: 1.1rem;
  flex: 0 0 auto;
  margin-top: 2px;
  accent-color: var(--color-primario);
}

.curso-card:hover {
  border-color: var(--color-primario);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.curso-card.seleccionado {
  background: rgba(37, 99, 235, 0.04);
  border-color: var(--color-primario);
}

.curso-check {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 2px solid var(--color-borde);
  border-radius: var(--radio-sm);
  background: var(--color-fondo);
  flex-shrink: 0;
  transition: all 0.15s ease;
  margin-top: 2px;
}

.curso-card.seleccionado .curso-check {
  background: var(--color-primario);
  border-color: var(--color-primario);
  color: #ffffff;
}

.check-icon {
  stroke-width: 3;
}

.curso-cuerpo {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.curso-codigo-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-primario);
  letter-spacing: 0.5px;
}

.curso-titulo {
  font-size: var(--fuente-tamano-sm);
  font-weight: 600;
  color: var(--color-texto);
  line-height: 1.3;
}

.curso-detalles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-2);
  margin-top: 4px;
  font-size: var(--fuente-tamano-xs);
  color: var(--color-texto-secundario);
}

.curso-area {
  background: var(--color-fondo);
  padding: 1px 6px;
  border-radius: var(--radio-sm);
}

.curso-horas {
  font-weight: 500;
}

.modal-footer-acciones {
  display: flex;
  justify-content: flex-end;
  gap: var(--espacio-3);
  width: 100%;
}
</style>
