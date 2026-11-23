<script setup lang="ts">
import BasePestanas from './BasePestanas.vue';
import type { Pestana } from './tipos';

interface Props {
  pestanas: Pestana[];
  etiqueta?: string;
  modelValue?: string;
  /** Variante oficial según Sección 6.1: `subrayado` (6.1.1) o `segmentado` (6.1.2). */
  variante?: 'subrayado' | 'segmentado';
}

withDefaults(defineProps<Props>(), {
  etiqueta: 'Pestañas',
  modelValue: undefined,
  variante: 'subrayado',
});

const emit = defineEmits<{ 'update:modelValue': [valor: string] }>();
</script>

<template>
  <div class="base-tabs-contenedor">
    <BasePestanas
      :pestanas="pestanas"
      :etiqueta="etiqueta"
      :model-value="modelValue"
      :variante="variante"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <div v-if="$slots.default" class="base-tabs__panel">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.base-tabs-contenedor {
  display: flex;
  flex-direction: column;
}

.base-tabs__panel {
  margin-top: var(--espaciado-2xl);
}
</style>
