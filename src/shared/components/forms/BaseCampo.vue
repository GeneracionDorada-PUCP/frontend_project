<script setup lang="ts">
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
      {{ error }}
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
  color: var(--color-error);
}
</style>
