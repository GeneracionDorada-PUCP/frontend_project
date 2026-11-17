<script setup lang="ts">
import { computed } from 'vue';

import BaseBadgeEstado from '@/shared/components/data/BaseBadgeEstado.vue';

import type { EstadoPersona } from '../types/usuarios';
import { pastillaDeEstado, type PerfilConEstado } from '../utils/estadoPersona';

const props = defineProps<{ estado?: EstadoPersona | null; perfil: PerfilConEstado }>();

/** El servidor decide el estado; aquí solo se pinta. Sin estado no hay pastilla. */
const pastilla = computed(() => pastillaDeEstado(props.estado, props.perfil));
</script>

<template>
  <BaseBadgeEstado
    v-if="pastilla"
    :estado="pastilla.estado"
    :etiqueta="pastilla.etiqueta"
    :title="pastilla.ayuda"
  />
</template>
