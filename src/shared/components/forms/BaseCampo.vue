<script setup lang="ts">
import { CircleAlert } from '@lucide/vue';

interface Props {
  idControl: string;
  etiqueta?: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
}

withDefaults(defineProps<Props>(), {
  etiqueta: undefined,
  obligatorio: false,
  ayuda: undefined,
  error: undefined,
});
</script>

<template>
  <div class="base-campo">
    <label v-if="etiqueta" class="base-campo__etiqueta" :for="idControl">
      {{ etiqueta }}
      <span v-if="obligatorio" class="base-campo__asterisco" aria-hidden="true">*</span>
    </label>

    <slot />

    <p v-if="error" :id="`${idControl}-error`" class="base-campo__mensaje base-campo__error">
      <CircleAlert class="base-campo__icono-error" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
    <p v-else-if="ayuda" :id="`${idControl}-ayuda`" class="base-campo__mensaje">{{ ayuda }}</p>
  </div>
</template>

<style scoped>
.base-campo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-sm);
}

.base-campo__etiqueta {
  font-size: var(--texto-secundario);
  font-weight: 500;
  line-height: 1.5;
  color: var(--color-texto);
}

.base-campo__asterisco {
  margin-left: var(--espacio-xs);
  font-weight: 700;
  color: var(--color-error);
}

.base-campo__mensaje {
  font-size: var(--texto-pequeno);
  color: var(--color-texto-secundario);
}

.base-campo__error {
  display: flex;
  gap: var(--espacio-xs);
  align-items: flex-start;
  color: var(--color-error);
}

/* El icono acompaña al color para que el error no dependa solo de él (Estándar GUI 2.1). */
.base-campo__icono-error {
  flex-shrink: 0;
  width: 1.25em;
  height: 1.25em;
}
</style>
