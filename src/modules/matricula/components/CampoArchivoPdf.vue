<script setup lang="ts">
import { ref, useId } from 'vue';
import { FileText, Paperclip, X } from '@lucide/vue';

import { formatearTamano } from '@/modules/matricula/utils/formato';
import { validarArchivoPdf } from '@/modules/matricula/utils/validacionesMatricula';

interface Props {
  titulo: string;
  ayuda?: string;
  /** Nombre del PDF enviado antes, que se conserva si no se adjunta otro. */
  archivoPrevio?: string | null;
  error?: string;
}

withDefaults(defineProps<Props>(), {
  ayuda: 'Formato PDF, tamaño máx. 5 MB',
  archivoPrevio: null,
  error: undefined,
});

const archivo = defineModel<File | null>({ default: null });

const idControl = useId();
const errorLocal = ref<string | null>(null);
const entrada = ref<HTMLInputElement | null>(null);

function handleSeleccion(evento: Event): void {
  const elegido = (evento.target as HTMLInputElement).files?.[0];
  if (!elegido) {
    return;
  }
  const error = validarArchivoPdf(elegido);
  errorLocal.value = error ?? null;
  if (!error) {
    archivo.value = elegido;
  }
  if (entrada.value) {
    entrada.value.value = '';
  }
}

function handleQuitar(): void {
  archivo.value = null;
}
</script>

<template>
  <div class="campo-archivo" :class="{ 'campo-archivo--error': error || errorLocal }">
    <FileText class="campo-archivo__icono" aria-hidden="true" />
    <div class="campo-archivo__textos">
      <p class="campo-archivo__titulo">{{ titulo }}</p>
      <p v-if="archivo" class="campo-archivo__ayuda">
        {{ archivo.name }} · {{ formatearTamano(archivo.size) }}
      </p>
      <p v-else-if="archivoPrevio" class="campo-archivo__ayuda">Ya enviado: {{ archivoPrevio }}</p>
      <p v-else class="campo-archivo__ayuda">{{ ayuda }}</p>
    </div>
    <button
      v-if="archivo"
      type="button"
      class="campo-archivo__accion"
      :aria-label="`Quitar ${archivo.name}`"
      @click="handleQuitar"
    >
      <X aria-hidden="true" />
    </button>
    <label v-else class="campo-archivo__accion campo-archivo__adjuntar" :for="idControl">
      <Paperclip aria-hidden="true" />
      Adjuntar PDF
    </label>
    <input
      :id="idControl"
      ref="entrada"
      type="file"
      accept="application/pdf,.pdf"
      class="campo-archivo__entrada"
      @change="handleSeleccion"
    />
  </div>
  <p v-if="errorLocal || error" class="campo-archivo__error" role="alert">
    {{ errorLocal ?? error }}
  </p>
</template>

<style scoped>
/* 4.3 Carga de archivo PDF */
.campo-archivo {
  display: flex;
  gap: var(--espaciado-md);
  align-items: center;
  padding: var(--espaciado-md);
  background-color: var(--color-superficie-neutra);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-sm);
}

.campo-archivo--error {
  border-color: var(--color-error);
}

.campo-archivo__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-primario);
}

.campo-archivo__textos {
  flex: 1;
  min-width: 0;
}

.campo-archivo__titulo {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-texto);
}

.campo-archivo__ayuda {
  overflow: hidden;
  font-size: var(--fuente-pequeno);
  color: var(--color-texto-secundario);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.campo-archivo__accion {
  display: inline-flex;
  flex-shrink: 0;
  gap: var(--espaciado-xs);
  align-items: center;
  justify-content: center;
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  cursor: pointer;
  background-color: var(--color-primario-10);
  border: none;
  border-radius: var(--radio-sm);
}

.campo-archivo__accion svg {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.campo-archivo__adjuntar:focus-within,
.campo-archivo__accion:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.campo-archivo__entrada {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.campo-archivo__error {
  margin-top: var(--espaciado-xs);
  font-size: var(--fuente-pequeno);
  color: var(--color-error);
}
</style>
