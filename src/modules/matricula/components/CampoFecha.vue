<script setup lang="ts">
import { computed, useId } from 'vue';

import BaseCampo from '@/shared/components/forms/BaseCampo.vue';

interface Props {
  id?: string;
  etiqueta?: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  deshabilitado?: boolean;
  /** Fecha máxima permitida en formato AAAA-MM-DD. */
  maximo?: string;
}

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  obligatorio: false,
  ayuda: undefined,
  error: undefined,
  deshabilitado: false,
  maximo: undefined,
});

/** Fecha en formato AAAA-MM-DD, el que usa el campo nativo y acepta el backend. */
const valor = defineModel<string>({ default: '' });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
</script>

<template>
  <BaseCampo
    :id-control="idControl"
    :etiqueta="etiqueta"
    :obligatorio="obligatorio"
    :ayuda="ayuda"
    :error="error"
  >
    <input
      v-bind="$attrs"
      :id="idControl"
      v-model="valor"
      type="date"
      class="campo-fecha"
      :class="{ 'campo-fecha--error': error }"
      :max="maximo"
      :disabled="deshabilitado"
      :required="obligatorio"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? `${idControl}-error` : ayuda ? `${idControl}-ayuda` : undefined"
    />
  </BaseCampo>
</template>

<style scoped>
.campo-fecha {
  width: 100%;
  height: var(--alto-control);
  padding: 0 var(--espacio-md);
  font-size: var(--texto-normal);
  color: var(--color-texto);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-campo-borde);
  border-radius: var(--radio);
}

.campo-fecha:focus {
  outline: none;
  border-color: var(--color-primario);
  box-shadow: 0 0 0 3px var(--color-primario-suave);
}

.campo-fecha--error,
.campo-fecha--error:focus {
  border-color: var(--color-error);
}

.campo-fecha:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
  background-color: var(--color-campo-deshabilitado);
}
</style>
