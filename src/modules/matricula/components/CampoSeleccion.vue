<script setup lang="ts">
import { computed, useId } from 'vue';

import BaseCampo from '@/shared/components/forms/BaseCampo.vue';

export interface OpcionSeleccion {
  valor: string;
  texto: string;
  deshabilitada?: boolean;
}

interface Props {
  id?: string;
  etiqueta?: string;
  opciones: OpcionSeleccion[];
  placeholder?: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
  claseSelect?: string;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  placeholder: undefined,
  obligatorio: false,
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
  claseSelect: '',
});

const valor = defineModel<string>({ default: '' });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
const idDescripcion = computed(() => {
  if (props.error) {
    return `${idControl.value}-error`;
  }
  return props.ayuda ? `${idControl.value}-ayuda` : undefined;
});
</script>

<template>
  <BaseCampo
    :id-control="idControl"
    :etiqueta="etiqueta"
    :obligatorio="obligatorio"
    :ayuda="ayuda"
    :error="error"
  >
    <select
      v-bind="$attrs"
      :id="idControl"
      v-model="valor"
      class="campo-seleccion"
      :class="[
        claseSelect,
        { 'campo-seleccion--error': error, 'campo-seleccion--vacio': valor === '' },
      ]"
      :disabled="deshabilitado"
      :required="obligatorio"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="idDescripcion"
    >
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option
        v-for="opcion in opciones"
        :key="opcion.valor"
        :value="opcion.valor"
        :disabled="opcion.deshabilitada"
      >
        {{ opcion.texto }}
      </option>
    </select>
  </BaseCampo>
</template>

<style scoped>
.campo-seleccion {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espaciado-md);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  color: var(--color-texto);
  cursor: pointer;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-sm);
  transition:
    border-color var(--transicion-foco) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.campo-seleccion--vacio {
  color: var(--color-placeholder);
}

.campo-seleccion:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.campo-seleccion--error {
  border-color: var(--color-error);
}

.campo-seleccion--error:focus {
  border-color: var(--color-error);
  box-shadow: 0 0 0 3px var(--color-error-15);
}

.campo-seleccion:disabled {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}
</style>
