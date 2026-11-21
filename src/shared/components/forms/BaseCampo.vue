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
  gap: var(--espaciado-xs);
}

.base-campo__etiqueta {
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-campo__asterisco {
  margin-left: var(--espaciado-xs);
  font-weight: var(--peso-fuerte);
  color: var(--color-error);
}

.base-campo__mensaje {
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.base-campo__error {
  display: flex;
  gap: var(--espaciado-xs);
  align-items: center;
  padding: 0;
  color: var(--color-error);
  background: transparent;
  border: none;
}

/* El icono acompaña al color para que el error no dependa solo de él (Estándar GUI v4.0 4.1.4). */
.base-campo__icono-error {
  flex-shrink: 0;
  width: var(--icono-xs);
  height: var(--icono-xs);
  color: var(--color-error);
}
</style>
