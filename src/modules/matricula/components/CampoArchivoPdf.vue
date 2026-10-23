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
.campo-archivo {
  display: flex;
  gap: var(--espacio-md);
  align-items: center;
  padding: var(--espacio-md);
  background-color: var(--color-fondo);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.campo-archivo--error {
  border-color: var(--color-error);
}

.campo-archivo__icono {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  color: var(--color-error);
}

.campo-archivo__textos {
  flex: 1;
  min-width: 0;
}

.campo-archivo__titulo {
  font-size: var(--texto-secundario);
  font-weight: 500;
}

.campo-archivo__ayuda {
  overflow: hidden;
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.campo-archivo__accion {
  display: inline-flex;
  flex-shrink: 0;
  gap: var(--espacio-xs);
  align-items: center;
  padding: var(--espacio-xs) var(--espacio-sm);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  color: var(--color-primario);
  cursor: pointer;
  background-color: var(--color-primario-suave);
  border: none;
  border-radius: var(--radio);
}

.campo-archivo__accion svg {
  width: 16px;
  height: 16px;
}

.campo-archivo__adjuntar:focus-within,
.campo-archivo__accion:focus-visible {
  outline: 2px solid var(--color-primario);
}

.campo-archivo__entrada {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.campo-archivo__error {
  margin-top: var(--espacio-xs);
  font-size: var(--texto-pequeno);
  color: var(--color-error);
}
</style>
