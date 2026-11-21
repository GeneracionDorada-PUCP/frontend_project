<script setup lang="ts">
import type { Component } from 'vue';

import BaseCard, { type TendenciaKPI } from './BaseCard.vue';

interface Props {
  etiqueta: string;
  valor: string | number;
  icono?: Component;
  tonoIcono?: 'primario' | 'exito' | 'advertencia' | 'error' | 'info';
  tendencia?: TendenciaKPI;
  pie?: string;
  clicable?: boolean;
}

withDefaults(defineProps<Props>(), {
  icono: undefined,
  tonoIcono: 'primario',
  tendencia: undefined,
  pie: undefined,
  clicable: false,
});

const emit = defineEmits<{ click: [evento: MouseEvent | KeyboardEvent] }>();
</script>

<template>
  <BaseCard
    variante="kpi"
    :etiqueta="etiqueta"
    :valor="valor"
    :icono="icono"
    :tono-icono="tonoIcono"
    :tendencia="tendencia"
    :pie="pie"
    :clicable="clicable"
    @click="emit('click', $event)"
  >
    <slot />
    <template v-if="$slots.tendencia" #tendencia>
      <slot name="tendencia" />
    </template>
    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </BaseCard>
</template>
