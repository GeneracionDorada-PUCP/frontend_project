<script setup lang="ts">
import { computed } from 'vue';

import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';

import { pastillaPorCuenta } from '../utils/estadoPorCuenta';

const props = defineProps<{ estadoCuenta?: string | null }>();

/** Sin cuenta, o sin el dato, no hay pastilla: no se inventa un estado. */
const pastilla = computed(() => pastillaPorCuenta(props.estadoCuenta));
</script>

<template>
  <BaseBadgeEstado v-if="pastilla" :estado="pastilla.estado" :etiqueta="pastilla.etiqueta" />
</template>
