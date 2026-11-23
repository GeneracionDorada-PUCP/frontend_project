<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import {
  AlertCircle,
  CheckCircle2,
  Save,
  Search,
  Shield,
  Trash2,
  Users,
} from '@lucide/vue';
import BaseLoader from '@/shared/components/feedback/BaseLoader.vue';

import BaseAlerta from '@/shared/components/feedback/BaseAlerta.vue';
import BaseBoton from '@/shared/components/forms/BaseBoton.vue';
import BaseInput from '@/shared/components/forms/BaseInput.vue';
import BaseModal from '@/shared/components/overlays/BaseModal.vue';
import BaseSelect from '@/shared/components/forms/BaseSelect.vue';
import type { OpcionSelect } from '@/shared/components/forms/tipos';
import { useErrorApi } from '@/shared/composables/useErrorApi';
import { useToast } from '@/shared/composables/useToast';
import { usuariosService } from '../services/usuariosService';
import { useCatalogosUsuariosStore } from '../stores/catalogosUsuariosStore';
import type { DocenteItem, SeccionDisponibleTutoria, TutoriaDocente } from '../types/usuarios';
import { formatearNombre } from '../utils/presentarPersona';

const props = defineProps<{
  abierto: boolean;
  docente: DocenteItem | null;
}>();

const emit = defineEmits<{
  'update:abierto': [valor: boolean];
  guardado: [];
}>();

const modelAbierto = computed({
  get: () => props.abierto,
  set: (val) => emit('update:abierto', val),
});

const { mensaje, tipoAlerta, manejarError, limpiarError } = useErrorApi();
const toast = useToast();

// Los años vienen del store de catálogos, que los pide una sola vez y los comparte con las demás ventanas.
const catalogos = useCatalogosUsuariosStore();
const { anios } = storeToRefs(catalogos);
const anioSeleccionadoId = ref<string>('');
const seccionesDisponibles = ref<SeccionDisponibleTutoria[]>([]);
const seccionSeleccionadaId = ref<string>('');
const tutoriaActual = ref<TutoriaDocente | null>(null);

const cargando = ref(false);
const cargandoSecciones = ref(false);
const guardando = ref(false);
const busqueda = ref('');
const gradoSeleccionadoId = ref('');

const nombreCompleto = computed(() => {
  if (!props.docente) {
    return '';
  }
  const { nombres, apellidoPaterno, apellidoMaterno } = props.docente.persona;
  return `${nombres} ${apellidoPaterno} ${apellidoMaterno || ''}`.trim();
});

const opcionesAnio = computed<OpcionSelect[]>(() =>
  anios.value.map((a) => ({
    valor: a.id,
    etiqueta: `Año Lectivo ${a.anio} ${a.activo === 'ACTIVO' ? ' (Activo)' : ''}`,
  })),
);

const opcionesGrado = computed<OpcionSelect[]>(() => [
  { valor: '', etiqueta: 'Todos los grados' },
  ...Array.from(
    new Map(seccionesDisponibles.value.map((seccion) => [seccion.grado.id, seccion.grado.nombre])),
  ).map(([valor, etiqueta]) => ({ valor, etiqueta })),
]);

const seccionesFiltradas = computed(() => {
  const q = busqueda.value.toLowerCase().trim();
  return seccionesDisponibles.value.filter((s) => {
    const coincideSeccion = !q || s.nombre.toLowerCase().includes(q);
    const coincideGrado = !gradoSeleccionadoId.value || s.grado.id === gradoSeleccionadoId.value;
    return coincideSeccion && coincideGrado;
  });
});

async function cargarAnios(): Promise<void> {
  cargando.value = true;
  try {
    await catalogos.cargarAnios();
    const elegido = anios.value.find((a) => a.activo === 'ACTIVO') ?? anios.value[0];
    if (elegido && !anioSeleccionadoId.value) {
      anioSeleccionadoId.value = elegido.id;
    }
  } catch (err) {
    manejarError(err);
  } finally {
    cargando.value = false;
  }
}

/**
 * Tutorías del docente pedidas por adelantado al abrir la ventana, para que salgan junto con los
 * años; la siguiente carga las usa en lugar de pedirlas otra vez.
 */
let tutoriasAdelantadas: Promise<TutoriaDocente[]> | null = null;

function obtenerTutorias(docenteId: string): Promise<TutoriaDocente[]> {
  const adelantadas = tutoriasAdelantadas;
  tutoriasAdelantadas = null;
  return adelantadas ?? usuariosService.obtenerTutoriasDocente(docenteId);
}

/** Pide las tutorías del docente; `async` para que un fallo inmediato llegue como rechazo y no como excepción. */
async function pedirTutorias(docenteId: string): Promise<TutoriaDocente[]> {
  return usuariosService.obtenerTutoriasDocente(docenteId);
}

async function cargarTutoriaYSecciones(): Promise<void> {
  if (!props.docente || !anioSeleccionadoId.value) {
    tutoriasAdelantadas = null;
    return;
  }
  cargandoSecciones.value = true;
  limpiarError();
  seccionSeleccionadaId.value = '';
  gradoSeleccionadoId.value = '';

  try {
    const [resTutorias, resDisponibles] = await Promise.all([
      obtenerTutorias(props.docente.id),
      usuariosService.listarSeccionesDisponiblesTutoria(anioSeleccionadoId.value),
    ]);

    // Buscar si ya tiene tutoría en este año lectivo
    const tut = resTutorias.find((t) => {
      const anioId = t.anioEscolar?.id || t.anio_escolar_id;
      return anioId === anioSeleccionadoId.value;
    });
    tutoriaActual.value = tut || null;
    seccionesDisponibles.value = resDisponibles;
  } catch (err) {
    manejarError(err);
  } finally {
    cargandoSecciones.value = false;
  }
}

/**
 * Al abrir: las tutorías del docente (que no dependen del año) salen a la vez que los años y, con
 * el año elegido, se piden las secciones. Si elegir el año lo cambia, la carga la hace el observador
 * del año y aquí no se repite.
 */
async function abrirCargando(): Promise<void> {
  if (props.docente) {
    tutoriasAdelantadas = pedirTutorias(props.docente.id);
    // Si la carga no llega a usarlas, su fallo no debe quedar sin atender.
    void tutoriasAdelantadas.catch(() => undefined);
  }
  const anioAntes = anioSeleccionadoId.value;
  await cargarAnios();
  if (anioSeleccionadoId.value === anioAntes) {
    await cargarTutoriaYSecciones();
  }
}

watch(
  () => props.abierto,
  async (abierto) => {
    if (abierto) {
      limpiarError();
      busqueda.value = '';
      gradoSeleccionadoId.value = '';
      await abrirCargando();
    }
  },
  { immediate: true },
);

watch(
  () => anioSeleccionadoId.value,
  async (nuevoId) => {
    if (props.abierto && nuevoId) {
      await cargarTutoriaYSecciones();
    }
  },
);

async function asignar(): Promise<void> {
  if (!props.docente || !seccionSeleccionadaId.value) {
    return;
  }
  guardando.value = true;
  limpiarError();

  try {
    // Si ya tiene una tutoría activa en este año y es distinta, primero la liberamos
    const tutoriaActualId = tutoriaActual.value?.seccionId || tutoriaActual.value?.id;
    if (tutoriaActualId && tutoriaActualId !== seccionSeleccionadaId.value) {
      await usuariosService.asignarTutorSeccion(tutoriaActualId, null);
    }

    await usuariosService.asignarTutorSeccion(seccionSeleccionadaId.value, props.docente.id);
    toast.exito(`Tutoría asignada a ${formatearNombre(props.docente.persona)}.`);
    emit('guardado');
    await cargarTutoriaYSecciones();
  } catch (err) {
    manejarError(err);
  } finally {
    guardando.value = false;
  }
}

async function removerTutoria(): Promise<void> {
  if (!tutoriaActual.value) {
    return;
  }
  const seccionId = tutoriaActual.value.seccionId || tutoriaActual.value.id;
  if (!seccionId) {
    return;
  }

  guardando.value = true;
  limpiarError();

  try {
    await usuariosService.asignarTutorSeccion(seccionId, null);
    toast.exito(
      `Se quitó la tutoría de ${props.docente ? formatearNombre(props.docente.persona) : 'el docente'}.`,
    );
    emit('guardado');
    await cargarTutoriaYSecciones();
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
    tamano="tutoria"
    :titulo="`Asignación de Tutoría: ${nombreCompleto || 'Docente'}`"
  >
    <div class="tutoria-modal-cuerpo">
      <BaseAlerta
        v-if="mensaje"
        :tipo="tipoAlerta"
        :mensaje="mensaje"
        descartable
        @descartar="limpiarError"
      />

      <!-- Banner del Docente -->
      <div v-if="docente" class="docente-banner">
        <div class="docente-avatar">
          <Shield :size="24" />
        </div>
        <div class="docente-info">
          <h4 class="docente-nombre">{{ nombreCompleto }}</h4>
          <div class="docente-meta">
            <span
              >Código: <strong>{{ docente.codigoDocente }}</strong></span
            >
            <span
              >DNI: <strong>{{ docente.persona.dni }}</strong></span
            >
          </div>
        </div>
      </div>

      <!-- Selector de Año Lectivo -->
      <div class="anio-selector-card">
        <BaseSelect
          v-model="anioSeleccionadoId"
          etiqueta="Año Lectivo para Tutoría"
          :opciones="opcionesAnio"
          :deshabilitado="cargando || cargandoSecciones || guardando"
        />
      </div>

      <!-- Sección de Tutoría Actual si existe -->
      <div v-if="tutoriaActual" class="tutoria-actual-card">
        <div class="tutoria-actual-cabecera">
          <div class="tutoria-icon">
            <CheckCircle2 :size="20" class="text-success" />
          </div>
          <div class="tutoria-actual-datos">
            <span class="etiqueta-sub">Tutoría Asignada en este Año:</span>
            <span class="seccion-destacada">
              {{ tutoriaActual.grado?.nombre || 'Grado' }} - Sección
              {{ tutoriaActual.seccionNombre || tutoriaActual.nombre }}
            </span>
            <span v-if="tutoriaActual.aforo" class="aforo-text">
              Aforo: {{ tutoriaActual.aforo }} estudiantes
            </span>
          </div>
        </div>
        <BaseBoton variante="eliminar" :cargando="guardando" @click="removerTutoria">
          <template #icono-izquierda>
            <Trash2 :size="14" />
          </template>
          Liberar Tutoría
        </BaseBoton>
      </div>

      <!-- Nota Informativa -->
      <div class="info-tutoria">
        <AlertCircle :size="16" class="icon-info" />
        <p>
          Solo se listan las secciones que <strong>aún no tienen un tutor asignado</strong> en el
          año lectivo seleccionado. Un docente solo puede ser tutor de una sección por año lectivo.
        </p>
      </div>

      <!-- Lista de Secciones Disponibles -->
      <div class="secciones-disponibles-header">
        <h5 class="subtitulo">Secciones Disponibles Sin Tutor</h5>
        <div class="filtros-secciones">
          <BaseInput v-model="busqueda" etiqueta="" placeholder="Buscar por sección...">
            <template #icono-izquierda>
              <Search :size="16" class="icon-muted" />
            </template>
          </BaseInput>
          <BaseSelect
            v-model="gradoSeleccionadoId"
            etiqueta=""
            :opciones="opcionesGrado"
            :deshabilitado="cargandoSecciones || guardando"
          />
        </div>
      </div>

      <!-- Loading state -->
      <BaseLoader
        v-if="cargandoSecciones"
        texto="Buscando secciones sin tutor asignado..."
        tamano="grande"
      />

      <!-- Listado de Secciones -->
      <div v-else-if="seccionesFiltradas.length > 0" class="secciones-lista">
        <label
          v-for="sec in seccionesFiltradas"
          :key="sec.id"
          class="seccion-item-btn"
          :class="{ seleccionado: seccionSeleccionadaId === sec.id }"
          @click="seccionSeleccionadaId = sec.id"
        >
          <input
            v-model="seccionSeleccionadaId"
            class="seccion-radio"
            type="radio"
            name="seccion-tutoria"
            :value="sec.id"
            :aria-label="`${sec.grado.nombre}, sección ${sec.nombre}`"
          />
          <div class="seccion-item-info">
            <div class="seccion-titulo">
              <span class="grado-badge">{{ sec.grado.nombre }}</span>
              <span class="seccion-nombre">Sección "{{ sec.nombre }}"</span>
            </div>
            <div class="seccion-sub">
              <Users :size="14" />
              <span>Aforo máximo: {{ sec.aforo }} alumnos</span>
            </div>
          </div>
        </label>
      </div>

      <!-- Vacío si no hay disponibles -->
      <div v-else class="estado-vacio">
        <p>
          No hay secciones disponibles sin tutor para este año lectivo
          {{ busqueda ? `con el filtro "${busqueda}"` : '' }}.
        </p>
      </div>
    </div>

    <template #pie>
      <div class="modal-footer-acciones">
        <BaseBoton variante="cancelar" :deshabilitado="guardando" @click="modelAbierto = false">
          Cerrar
        </BaseBoton>
        <BaseBoton
          variante="primario"
          :cargando="guardando"
          :deshabilitado="!seccionSeleccionadaId || cargandoSecciones"
          @click="asignar"
        >
          <template #icono-izquierda>
            <Save :size="18" />
          </template>
          Asignar como Tutor
        </BaseBoton>
      </div>
    </template>
  </BaseModal>
</template>

<style scoped>
.tutoria-modal-cuerpo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  padding-right: var(--espacio-xs);
  min-width: 0;
}

.docente-banner {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  background: var(--color-primario-5);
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
  gap: 2px;
  min-width: 0;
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
  gap: var(--espacio-md);
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.anio-selector-card {
  padding: var(--espacio-md);
  background: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.tutoria-actual-card {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-md) var(--espacio-lg);
  background: rgba(34, 197, 94, 0.08);
  border: 1px solid rgba(34, 197, 94, 0.3);
  border-radius: var(--radio-md);
}

@media (min-width: 640px) {
  .tutoria-actual-card {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.tutoria-actual-cabecera {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
}

.tutoria-icon {
  flex-shrink: 0;
}

.text-success {
  color: var(--color-exito);
}

.tutoria-actual-datos {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.etiqueta-sub {
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  color: var(--color-exito);
  letter-spacing: 0.5px;
}

.seccion-destacada {
  font-size: var(--fuente-cuerpo);
  font-weight: 700;
  color: var(--color-texto);
}

.aforo-text {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.info-tutoria {
  display: flex;
  align-items: flex-start;
  gap: var(--espacio-sm);
  padding: var(--espacio-md);
  background: var(--color-fondo);
  border-left: 3px solid var(--color-primario);
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  line-height: 1.4;
}

.icon-info {
  color: var(--color-primario);
  flex-shrink: 0;
  margin-top: 2px;
}

.secciones-disponibles-header {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
  padding-bottom: var(--espacio-md);
  border-bottom: 1px solid var(--color-borde);
}

@media (min-width: 640px) {
  .secciones-disponibles-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.filtros-secciones {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(180px, 220px);
  gap: var(--espacio-md);
  width: min(100%, 430px);
  min-width: 0;
}

.filtros-secciones > * {
  min-width: 0;
}

.subtitulo {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: 600;
  color: var(--color-texto);
  letter-spacing: 0.01em;
}

@media (max-width: 700px) {
  .secciones-disponibles-header {
    align-items: stretch;
  }

  .filtros-secciones {
    grid-template-columns: 1fr;
    width: 100%;
  }
}

.estado-cargando,
.estado-vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  color: var(--color-texto-secundario);
  text-align: center;
  gap: var(--espacio-sm);
  font-size: var(--fuente-secundario);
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

.secciones-lista {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--espacio-lg);
  margin-top: var(--espacio-lg);
  max-height: none;
  overflow: visible;
  padding: 2px;
}

@media (max-width: 700px) {
  .secciones-lista {
    grid-template-columns: 1fr;
  }
}

.seccion-item-btn {
  display: flex;
  align-items: center;
  gap: var(--espacio-md);
  padding: var(--espacio-lg);
  background: var(--color-superficie);
  border: 1.5px solid var(--color-borde);
  border-radius: var(--radio-md);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;
  font-family: inherit;
  width: 100%;
  min-width: 0;
  min-height: 72px;
}

.seccion-radio {
  width: 1.1rem;
  height: 1.1rem;
  flex: 0 0 auto;
  accent-color: var(--color-primario);
}

.seccion-item-btn:hover {
  border-color: var(--color-primario);
  background: rgba(37, 99, 235, 0.02);
}

.seccion-item-btn.seleccionado {
  border-color: var(--color-primario);
  background: rgba(37, 99, 235, 0.05);
  box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.08);
}

.radio-indicador {
  width: 20px;
  height: 20px;
  border-radius: var(--radio-pill);
  border: 2px solid var(--color-borde);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.seccion-item-btn.seleccionado .radio-indicador {
  border-color: var(--color-primario);
}

.radio-punto {
  width: 10px;
  height: 10px;
  border-radius: var(--radio-pill);
  background: transparent;
  transition: background 0.15s ease;
}

.radio-punto.activo {
  background: var(--color-primario);
}

.seccion-item-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.seccion-titulo {
  display: flex;
  align-items: center;
  gap: var(--espacio-sm);
  flex-wrap: wrap;
}

.grado-badge {
  background: var(--color-fondo);
  padding: 2px 8px;
  border-radius: var(--radio-sm);
  font-size: var(--fuente-pequeno);
  font-weight: 600;
  color: var(--color-texto);
}

.seccion-nombre {
  font-size: var(--fuente-secundario);
  font-weight: 600;
  color: var(--color-texto);
  overflow-wrap: anywhere;
}

.seccion-sub {
  display: flex;
  align-items: center;
  gap: var(--espacio-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  overflow-wrap: anywhere;
}

.modal-footer-acciones {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  width: 100%;
}
</style>
