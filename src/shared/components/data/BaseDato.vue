<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  etiqueta: string;
  /** Valor a mostrar. Si está vacío (y no hay slot) se muestra «—». */
  valor?: string | number | null;
}

const props = withDefaults(defineProps<Props>(), {
  valor: undefined,
});

const textoValor = computed(() => {
  if (props.valor === undefined || props.valor === null || props.valor === '') {
    return '—';
  }
  return String(props.valor);
});
</script>

<template>
  <div class="base-dato">
    <span class="base-dato__etiqueta">{{ etiqueta }}</span>
    <span class="base-dato__valor">
      <slot>{{ textoValor }}</slot>
    </span>
  </div>
</template>

<style scoped>
/* Anexo v4.1 §4.1.5: etiqueta 14 px secundaria arriba, valor 16 px debajo, separación 4 px */
.base-dato {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  min-width: 0;
  margin: 0;
}

.base-dato__etiqueta {
  margin: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.base-dato__valor {
  margin: 0;
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  overflow-wrap: anywhere;
}
</style>
