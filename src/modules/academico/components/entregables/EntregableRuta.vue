<script setup lang="ts">
import { computed } from 'vue';
import type { Entregable } from '../../types/Entregable';
const props = withDefaults(defineProps<{ ruta: Entregable[]; navegable?: boolean }>(), {
  navegable: true,
});
const emit = defineEmits<{ navegar: [entregable: Entregable] }>();
const ancestros = computed(() => {
  const ids = new Set<string>();
  return props.ruta.filter((item) => {
    if (ids.has(item.id)) {
      return false;
    }
    ids.add(item.id);
    return true;
  });
});
</script>

<template>
  <nav aria-label="Ruta del entregable" class="ruta-entregable">
    <ol>
      <li v-for="(item, indice) in ancestros" :key="item.id">
        <span v-if="indice" class="separador" aria-hidden="true">›</span>
        <span v-if="indice === ancestros.length - 1" aria-current="page">{{ item.nombre }}</span>
        <button v-else-if="navegable" type="button" @click="emit('navegar', item)">
          {{ item.nombre }}
        </button>
        <span v-else>{{ item.nombre }}</span>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.ruta-entregable {
  max-height: 6rem;
  overflow: auto;
  font-size: var(--fuente-secundario);
}
ol {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espaciado-xs) var(--espaciado-sm);
  list-style: none;
  padding: 0;
  margin: 0;
}
li {
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: baseline;
  min-width: 0;
  max-width: 100%;
}
li > :last-child {
  overflow-wrap: anywhere;
  min-width: 0;
}
button {
  font: inherit;
  text-align: start;
  color: var(--color-primario);
  border: 0;
  background: transparent;
  text-decoration: underline;
  padding: var(--espaciado-xs);
  cursor: pointer;
}
button:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: -2px;
  border-radius: var(--radio-sm);
}
[aria-current] {
  font-weight: var(--peso-medio);
  color: var(--color-texto);
}
.separador {
  color: var(--color-texto-secundario);
}
</style>
