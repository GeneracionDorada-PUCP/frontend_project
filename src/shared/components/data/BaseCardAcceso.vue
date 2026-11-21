<script setup lang="ts">
import type { Component } from 'vue';

import BaseCard from './BaseCard.vue';

interface Props {
  titulo: string;
  descripcion?: string;
  icono?: Component;
}

withDefaults(defineProps<Props>(), {
  descripcion: undefined,
  icono: undefined,
});

const emit = defineEmits<{ click: [evento: MouseEvent | KeyboardEvent] }>();
</script>

<template>
  <BaseCard
    variante="acceso"
    :titulo="titulo"
    :descripcion="descripcion"
    :icono="icono"
    @click="emit('click', $event)"
  >
    <slot />
  </BaseCard>
</template>
