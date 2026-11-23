<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { BookOpen, GraduationCap, Save, Search } from '@lucide/vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import type { ComponenteCurricularItem, DocenteItem } from '../types/usuarios';
import { formatearNombre } from '../utils/presentarPersona';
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
const toast = useToast();

// Años y cursos vienen del store de catálogos, que los pide una sola vez y los comparte con las demás ventanas.
const catalogos = useCatalogosUsuariosStore();
const { anios } = storeToRefs(catalogos);
const cursos = ref<ComponenteCurricularItem[]>([]);
const anioSeleccionadoId = ref('');
const seleccionadosIds = ref<string[]>([]);
const busqueda = ref('');
const areaSeleccionada = ref('');
const cargando = ref(false);
const guardando = ref(false);

const nombreCompleto = computed(() => {
  if (!props.docente) {
    return '';
  }
  const { nombres, apellidoPaterno, apellidoMaterno } = props.docente.persona;
  return `${nombres} ${apellidoPaterno} ${apellidoMaterno || ''}`.trim();
});

const cursosFiltrados = computed(() => {
  const query = busqueda.value.toLowerCase().trim();
  return cursos.value.filter((c) => {
    if (areaSeleccionada.value && c.areaCurricular?.id !== areaSeleccionada.value) {
      return false;
    }
    if (!query) {
      return true;
    }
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

/** Espera los años y, la primera vez, deja elegido el año activo (o el primero). */
async function cargarAnios(): Promise<void> {
  await catalogos.cargarAnios();
  const activo = anios.value.find((a) => a.activo === 'ACTIVO') ?? anios.value[0];
  if (activo && !anioSeleccionadoId.value) {
    anioSeleccionadoId.value = activo.id;
  }
}

async function cargarCursos(): Promise<void> {
  cargando.value = true;
  limpiarError();
  try {
    const anioId = anioSeleccionadoId.value;
    if (anioId) {
      await catalogos.cargarCursosDelAnio(anioId);
      cursos.value = catalogos.cursosDelAnio(anioId);
    } else {
      await catalogos.cargarCursos();
      cursos.value = catalogos.cursos;
    }
  } catch (err) {
    manejarError(err);
  } finally {
    cargando.value = false;
  }
}

function inicializarSeleccion(): void {
  if (props.docente?.componentesCurriculares && props.docente.componentesCurriculares.length > 0) {
    seleccionadosIds.value = props.docente.componentesCurriculares.map((c) => c.id);
  } else if (props.docente?.docente_componente && props.docente.docente_componente.length > 0) {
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
      try {
        await cargarAnios();
      } catch (err) {
        manejarError(err);
        return;
      }
      await cargarCursos();
    }
  },
  { immediate: true },
);

watch(anioSeleccionadoId, async (nuevo, anterior) => {
  if (props.abierto && nuevo && nuevo !== anterior) {
    await cargarCursos();
  }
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
  if (!props.docente) {
    return;
  }
  guardando.value = true;
  limpiarError();

  try {
    const docenteActualizado = await usuariosService.actualizarDocente(props.docente.id, {
      componentesCurricularesIds: seleccionadosIds.value,
    });
    toast.exito(`Cursos de ${formatearNombre(props.docente.persona)} actualizados.`);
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
    tamano="amplio"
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
            <span class="meta-badge" :class="docente.activo ? 'badge-activo' : 'badge-inactivo'">
              {{ docente.activo ? 'Activo' : 'Inactivo' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Barra de herramientas: Búsqueda y acciones rápidas -->
      <div class="toolbar">
        <BaseSelect
          v-if="opcionesAnio.length"
          class="filtro-anio-modal"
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
          class="filtro-area-modal"
          v-model="areaSeleccionada"
          etiqueta="Área curricular"
          :opciones="opcionesArea"
          :deshabilitado="cargando || guardando"
        />

        <div class="acciones-rapidas" aria-label="Acciones sobre cursos visibles">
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
      <BaseLoader
        v-if="cargando"
        texto="Cargando catálogo curricular..."
        tamano="grande"
      />

      <!-- Lista compacta: las acciones se limitan a los resultados visibles. -->
      <div v-else-if="cursosFiltrados.length > 0" class="cursos-lista">
        <label
          v-for="curso in cursosFiltrados"
          :key="curso.id"
          class="curso-fila"
          :class="{ seleccionado: seleccionadosIds.includes(curso.id) }"
        >
          <input
            type="checkbox"
            :checked="seleccionadosIds.includes(curso.id)"
            :aria-label="`Habilitar ${curso.codigo} ${curso.nombre}`"
            @change="toggleCurso(curso.id)"
          />
          <div class="curso-cuerpo">
            <strong class="curso-titulo">{{ curso.nombre }}</strong>
            <div class="curso-detalles">
              <span class="curso-codigo-tag">{{ curso.codigo }}</span>
              <span v-if="curso.areaCurricular">{{ curso.areaCurricular.nombre }}</span>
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
        <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="modelAbierto = false">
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
  color: var(--color-texto-inverso);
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
  font-size: var(--fuente-pequeno);
  font-weight: 600;
}

.badge-activo {
  background: var(--color-exito-15, rgba(34, 197, 94, 0.15));
  color: var(--color-exito);
}

.badge-inactivo {
  background: var(--color-error-15, rgba(239, 68, 68, 0.15));
  color: var(--color-error);
}

.toolbar {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) minmax(220px, 1fr);
  grid-template-areas:
    'anio area'
    'busqueda busqueda'
    'acciones acciones';
  column-gap: 24px;
  row-gap: 18px;
  min-width: 0;
}

.filtro-anio-modal {
  grid-area: anio;
}

.filtro-area-modal {
  grid-area: area;
}

@media (max-width: 700px) {
  .toolbar {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 480px) {
  .toolbar {
    grid-template-columns: 1fr;
    grid-template-areas:
      'anio'
      'area'
      'busqueda'
      'acciones';
  }
}

.search-box {
  min-width: 0;
  grid-area: busqueda;
}

.acciones-rapidas {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--espacio-md);
  grid-column: 1 / -1;
  grid-area: acciones;
  padding-top: var(--espacio-sm);
  border-top: 1px solid var(--color-borde);
}

.btn-link {
  background: none;
  border: none;
  color: var(--color-primario);
  font-size: var(--fuente-pequeno);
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
  font-size: var(--fuente-pequeno);
}

.contador-badge {
  display: inline-flex;
  align-items: center;
  gap: var(--espaciado-sm);
  padding: var(--espaciado-sm) var(--espaciado-md);
  background: rgba(37, 99, 235, 0.05);
  border: 1px solid rgba(37, 99, 235, 0.15);
  border-radius: var(--radio);
  font-size: var(--fuente-pequeno);
  color: var(--color-primario);
  width: fit-content;
}

.estado-loading,
.estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-3xl) var(--espaciado-lg);
  color: var(--color-texto-secundario);
  text-align: center;
  gap: var(--espaciado-sm);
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

.cursos-lista {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
}

@media (max-width: 700px) {
  .cursos-lista {
    grid-template-columns: 1fr;
  }
}

.curso-fila {
  display: flex;
  align-items: center;
  gap: var(--espaciado-md);
  min-width: 0;
  padding: var(--espacio-md) var(--espacio-lg);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;
  font-family: inherit;
}

.curso-fila input[type='checkbox'] {
  width: 1.1rem;
  height: 1.1rem;
  flex: 0 0 auto;
  margin-top: 2px;
  accent-color: var(--color-primario);
}

.curso-fila:hover {
  border-color: var(--color-primario);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.curso-fila.seleccionado {
  background: rgba(37, 99, 235, 0.04);
  border-color: var(--color-primario);
}

.curso-cuerpo {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.curso-codigo-tag {
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  color: var(--color-primario);
  letter-spacing: 0.5px;
}

.curso-titulo {
  font-size: var(--fuente-secundario);
  font-weight: 600;
  color: var(--color-texto);
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.curso-detalles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-sm);
  margin-top: 3px;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.modal-footer-acciones {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  width: 100%;
}
</style>
