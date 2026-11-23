<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { Eye, FileText, Trash2, Upload } from '@lucide/vue';

import BaseCampo from './BaseCampo.vue';

interface Props {
  id?: string;
  etiqueta?: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
  maxMb?: number;
  accept?: string;
  /** Porcentaje de carga (0 a 100); si es un número, muestra la barra de progreso. */
  progreso?: number | null;
  /** Nombre de un archivo ya cargado en el servidor cuando `modelValue` es null. */
  nombreArchivo?: string;
  /** Tamaño en bytes del archivo ya cargado. */
  tamanoBytes?: number;
  /** Muestra el botón «Ver» en la fila de archivo cargado. */
  puedeVer?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  obligatorio: false,
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
  maxMb: 5,
  accept: 'application/pdf,.pdf',
  progreso: null,
  nombreArchivo: undefined,
  tamanoBytes: undefined,
  puedeVer: true,
});

const emit = defineEmits<{
  seleccionar: [archivo: File];
  ver: [archivo: File | null];
  quitar: [];
  errorValidacion: [mensaje: string];
}>();

const archivo = defineModel<File | null>({ default: null });

const inputArchivo = ref<HTMLInputElement | null>(null);
const arrastrando = ref(false);
const errorInterno = ref<string | undefined>(undefined);

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
const errorMostrado = computed(() => props.error ?? errorInterno.value);
const estaCargando = computed(
  () => typeof props.progreso === 'number' && props.progreso >= 0 && props.progreso < 100,
);
const tieneArchivo = computed(() => Boolean(archivo.value || props.nombreArchivo));
const nombreMostrado = computed(() => archivo.value?.name ?? props.nombreArchivo ?? '');
const tamanoMostrado = computed(() => {
  const bytes = archivo.value?.size ?? props.tamanoBytes;
  if (typeof bytes !== 'number' || Number.isNaN(bytes)) {
    return '';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  return `${(kb / 1024).toFixed(2)} MB`;
});

function abrirSelector(): void {
  if (!props.deshabilitado && !estaCargando.value) {
    inputArchivo.value?.click();
  }
}

function procesarArchivo(seleccionado: File | undefined): void {
  if (!seleccionado || props.deshabilitado) {
    return;
  }
  const esPdf =
    seleccionado.type === 'application/pdf' || seleccionado.name.toLowerCase().endsWith('.pdf');
  const limiteBytes = props.maxMb * 1024 * 1024;

  if (!esPdf || seleccionado.size > limiteBytes) {
    const mensaje = `El archivo debe ser un PDF de máximo ${props.maxMb} MB`;
    errorInterno.value = mensaje;
    emit('errorValidacion', mensaje);
    return;
  }

  errorInterno.value = undefined;
  archivo.value = seleccionado;
  emit('seleccionar', seleccionado);
}

function handleCambioInput(evento: Event): void {
  const destino = evento.target as HTMLInputElement;
  procesarArchivo(destino.files?.[0]);
  destino.value = '';
}

function handleDragOver(evento: DragEvent): void {
  if (!props.deshabilitado && !estaCargando.value) {
    evento.preventDefault();
    arrastrando.value = true;
  }
}

function handleDragLeave(): void {
  arrastrando.value = false;
}

function handleDrop(evento: DragEvent): void {
  arrastrando.value = false;
  if (!props.deshabilitado && !estaCargando.value) {
    evento.preventDefault();
    procesarArchivo(evento.dataTransfer?.files?.[0]);
  }
}

function handleVer(): void {
  emit('ver', archivo.value);
}

function handleQuitar(): void {
  if (!props.deshabilitado) {
    archivo.value = null;
    errorInterno.value = undefined;
    emit('quitar');
  }
}
</script>

<template>
  <BaseCampo
    :id-control="idControl"
    :etiqueta="etiqueta"
    :obligatorio="obligatorio"
    :ayuda="ayuda"
    :error="errorMostrado"
  >
    <input
      :id="idControl"
      ref="inputArchivo"
      type="file"
      class="base-dropzone__input"
      :accept="accept"
      :disabled="deshabilitado"
      @change="handleCambioInput"
    />

    <!-- Estado: Archivo cargado -->
    <div v-if="tieneArchivo && !estaCargando" class="base-dropzone__archivo">
      <FileText class="base-dropzone__icono-archivo" aria-hidden="true" />
      <div class="base-dropzone__datos">
        <p class="base-dropzone__nombre" :title="nombreMostrado">{{ nombreMostrado }}</p>
        <p v-if="tamanoMostrado" class="base-dropzone__tamano">{{ tamanoMostrado }}</p>
      </div>
      <div class="base-dropzone__acciones">
        <button
          v-if="puedeVer"
          type="button"
          class="base-dropzone__accion"
          aria-label="Ver archivo"
          title="Ver"
          @click="handleVer"
        >
          <Eye class="base-dropzone__icono-accion" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="base-dropzone__accion base-dropzone__accion--quitar"
          aria-label="Quitar archivo"
          title="Quitar"
          :disabled="deshabilitado"
          @click="handleQuitar"
        >
          <Trash2 class="base-dropzone__icono-accion" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- Estado: Zona de carga / arrastrando / cargando -->
    <div
      v-else
      role="button"
      :tabindex="deshabilitado ? -1 : 0"
      class="base-dropzone__zona"
      :class="{
        'base-dropzone__zona--arrastrando': arrastrando,
        'base-dropzone__zona--error': Boolean(errorMostrado),
        'base-dropzone__zona--deshabilitado': deshabilitado,
      }"
      :aria-disabled="deshabilitado ? 'true' : undefined"
      :aria-invalid="errorMostrado ? 'true' : undefined"
      @click="abrirSelector"
      @keydown.enter.prevent="abrirSelector"
      @keydown.space.prevent="abrirSelector"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
    >
      <template v-if="estaCargando">
        <div class="base-dropzone__progreso-contenedor">
          <div class="base-dropzone__barra">
            <div
              class="base-dropzone__relleno"
              :style="{ width: `${Math.min(100, Math.max(0, progreso ?? 0))}%` }"
            />
          </div>
          <span class="base-dropzone__porcentaje">{{ Math.round(progreso ?? 0) }} %</span>
        </div>
      </template>
      <template v-else>
        <Upload class="base-dropzone__icono-subir" aria-hidden="true" />
        <p class="base-dropzone__texto">
          Arrastre el PDF aquí o
          <span class="base-dropzone__enlace">seleccione un archivo</span>
        </p>
        <p class="base-dropzone__ayuda">Solo PDF · máx. {{ maxMb }} MB</p>
      </template>
    </div>
  </BaseCampo>
</template>

<style scoped>
.base-dropzone__input {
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

.base-dropzone__zona {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-2xl);
  text-align: center;
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 2px dashed var(--color-borde-campo);
  border-radius: var(--radio-md);
  transition:
    border-color var(--transicion-foco) ease-out,
    background-color var(--transicion-hover) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.base-dropzone__zona:hover:not(.base-dropzone__zona--deshabilitado) {
  border-color: var(--color-primario);
}

.base-dropzone__zona:focus-visible {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.base-dropzone__zona--arrastrando {
  background-color: var(--color-primario-8);
  border-color: var(--color-primario);
  border-style: solid;
}

.base-dropzone__zona--error {
  border-color: var(--color-error);
}

.base-dropzone__zona--deshabilitado {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.base-dropzone__icono-subir {
  width: var(--icono-lg);
  height: var(--icono-lg);
  color: var(--color-primario);
}

.base-dropzone__zona--deshabilitado .base-dropzone__icono-subir {
  color: var(--color-deshabilitado-texto);
}

.base-dropzone__texto {
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-dropzone__zona--deshabilitado .base-dropzone__texto {
  color: var(--color-deshabilitado-texto);
}

.base-dropzone__enlace {
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  text-decoration: underline;
}

.base-dropzone__zona--deshabilitado .base-dropzone__enlace {
  color: var(--color-deshabilitado-texto);
}

.base-dropzone__ayuda {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.base-dropzone__progreso-contenedor {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  align-items: center;
  width: 100%;
}

.base-dropzone__barra {
  width: 100%;
  height: 4px;
  overflow: hidden;
  background-color: var(--color-borde);
  border-radius: var(--radio-xs);
}

.base-dropzone__relleno {
  height: 100%;
  background-color: var(--color-primario);
  border-radius: var(--radio-xs);
  transition: width var(--transicion-foco) ease-out;
}

.base-dropzone__porcentaje {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.base-dropzone__archivo {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  padding: var(--espaciado-md);
  background-color: var(--color-superficie-neutra);
  border-radius: var(--radio-sm);
}

.base-dropzone__icono-archivo {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.base-dropzone__datos {
  flex: 1;
  min-width: 0;
}

.base-dropzone__nombre {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
  white-space: nowrap;
}

.base-dropzone__tamano {
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
}

.base-dropzone__acciones {
  display: flex;
  flex-shrink: 0;
  gap: var(--espaciado-xs);
  align-items: center;
}

.base-dropzone__accion {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--alto-control-sm);
  height: var(--alto-control-sm);
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: var(--radio-sm);
  transition:
    background-color var(--transicion-hover) ease-out,
    color var(--transicion-hover) ease-out;
}

.base-dropzone__accion:hover:not(:disabled) {
  color: var(--color-primario);
  background-color: var(--color-superficie);
}

.base-dropzone__accion--quitar:hover:not(:disabled) {
  color: var(--color-error);
}

.base-dropzone__accion:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-dropzone__accion:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

.base-dropzone__icono-accion {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

@media (prefers-reduced-motion: reduce) {
  .base-dropzone__zona,
  .base-dropzone__relleno,
  .base-dropzone__accion {
    transition: none;
  }
}
</style>
