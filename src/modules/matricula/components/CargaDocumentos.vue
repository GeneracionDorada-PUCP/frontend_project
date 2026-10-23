<script setup lang="ts">
import { ref, useId } from 'vue';
import { FileText, Upload, X } from '@lucide/vue';

import { formatearTamano } from '@/modules/matricula/utils/formato';
import {
  MAXIMO_DOCUMENTOS,
  validarArchivoPdf,
} from '@/modules/matricula/utils/validacionesMatricula';

interface Props {
  deshabilitado?: boolean;
}

withDefaults(defineProps<Props>(), { deshabilitado: false });

const archivos = defineModel<File[]>({ default: () => [] });

const idControl = useId();
const errores = ref<string[]>([]);
const entrada = ref<HTMLInputElement | null>(null);

function handleSeleccion(evento: Event): void {
  const elegidos = Array.from((evento.target as HTMLInputElement).files ?? []);
  const nuevosErrores: string[] = [];
  const validos: File[] = [];

  for (const archivo of elegidos) {
    const error = validarArchivoPdf(archivo);
    if (error) {
      nuevosErrores.push(error);
    } else if (!archivos.value.some((a) => a.name === archivo.name && a.size === archivo.size)) {
      validos.push(archivo);
    }
  }

  const total = [...archivos.value, ...validos];
  if (total.length > MAXIMO_DOCUMENTOS) {
    nuevosErrores.push(`Puede adjuntar como máximo ${MAXIMO_DOCUMENTOS} documentos.`);
  }
  archivos.value = total.slice(0, MAXIMO_DOCUMENTOS);
  errores.value = nuevosErrores;

  // Permite volver a elegir el mismo archivo después de quitarlo
  if (entrada.value) {
    entrada.value.value = '';
  }
}

function handleQuitar(indice: number): void {
  archivos.value = archivos.value.filter((_, i) => i !== indice);
}
</script>

<template>
  <div class="carga-documentos">
    <label
      class="carga-documentos__zona"
      :class="{ 'carga-documentos__zona--deshabilitada': deshabilitado }"
      :for="idControl"
    >
      <Upload class="carga-documentos__icono" aria-hidden="true" />
      <span class="carga-documentos__texto">Seleccionar documentos PDF</span>
      <span class="carga-documentos__ayuda">
        DNI, partida de nacimiento, certificado de estudios, etc. Solo PDF, máximo 5 MB cada uno.
      </span>
    </label>
    <input
      :id="idControl"
      ref="entrada"
      class="carga-documentos__entrada"
      type="file"
      accept="application/pdf,.pdf"
      multiple
      :disabled="deshabilitado"
      @change="handleSeleccion"
    />

    <ul v-if="archivos.length > 0" class="carga-documentos__lista">
      <li v-for="(archivo, indice) in archivos" :key="archivo.name + archivo.size">
        <FileText class="carga-documentos__icono-archivo" aria-hidden="true" />
        <span class="carga-documentos__nombre">{{ archivo.name }}</span>
        <span class="carga-documentos__tamano">{{ formatearTamano(archivo.size) }}</span>
        <button
          type="button"
          class="carga-documentos__quitar"
          :aria-label="`Quitar ${archivo.name}`"
          :disabled="deshabilitado"
          @click="handleQuitar(indice)"
        >
          <X aria-hidden="true" />
        </button>
      </li>
    </ul>

    <ul v-if="errores.length > 0" class="carga-documentos__errores" role="alert">
      <li v-for="error in errores" :key="error">{{ error }}</li>
    </ul>
  </div>
</template>

<style scoped>
.carga-documentos {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
}

.carga-documentos__zona {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  align-items: center;
  padding: var(--espacio-xl);
  text-align: center;
  cursor: pointer;
  background-color: var(--color-fondo);
  border: 2px dashed var(--color-campo-borde);
  border-radius: var(--radio);
}

.carga-documentos__zona:hover {
  border-color: var(--color-primario);
}

.carga-documentos__zona--deshabilitada {
  cursor: not-allowed;
  opacity: 0.6;
}

.carga-documentos__entrada {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.carga-documentos__entrada:focus-visible + .carga-documentos__lista,
.carga-documentos__zona:focus-within {
  outline: 2px solid var(--color-primario);
}

.carga-documentos__icono {
  width: 28px;
  height: 28px;
  color: var(--color-primario);
}

.carga-documentos__texto {
  font-weight: 500;
  color: var(--color-primario);
}

.carga-documentos__ayuda {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.carga-documentos__lista {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-xs);
  padding: 0;
  margin: 0;
  list-style: none;
}

.carga-documentos__lista li {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-md);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.carga-documentos__icono-archivo {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--color-error);
}

.carga-documentos__nombre {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.carga-documentos__tamano {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.carga-documentos__quitar {
  display: flex;
  padding: 0;
  color: var(--color-texto-secundario);
  cursor: pointer;
  background: none;
  border: none;
}

.carga-documentos__quitar svg {
  width: 18px;
  height: 18px;
}

.carga-documentos__quitar:hover {
  color: var(--color-error);
}

.carga-documentos__errores {
  padding-left: var(--espacio-lg);
  margin: 0;
  font-size: var(--texto-pequeno);
  color: var(--color-error);
}
</style>
