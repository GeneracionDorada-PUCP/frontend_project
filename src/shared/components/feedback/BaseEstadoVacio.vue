<script setup lang="ts">
import type { Component } from 'vue';
import { Inbox } from '@lucide/vue';

import BaseBoton from '../forms/BaseBoton.vue';

interface Props {
  mensaje: string;
  /** Texto de apoyo bajo el mensaje, por ejemplo qué hacer para salir del estado vacío. */
  descripcion?: string;
  icono?: Component;
  /** Texto del botón de acción; sin él, no se muestra ningún botón. */
  textoAccion?: string;
  accionDeshabilitada?: boolean;
}

withDefaults(defineProps<Props>(), {
  descripcion: undefined,
  icono: () => Inbox,
  textoAccion: undefined,
  accionDeshabilitada: false,
});

const emit = defineEmits<{ accion: [] }>();

function handleAccion(): void {
  emit('accion');
}
</script>

<template>
  <div class="base-estado-vacio">
    <component :is="icono" class="base-estado-vacio__icono" aria-hidden="true" />
    <p class="base-estado-vacio__mensaje">{{ mensaje }}</p>
    <p v-if="descripcion" class="base-estado-vacio__descripcion">{{ descripcion }}</p>
    <BaseBoton
      v-if="textoAccion"
      :deshabilitado="accionDeshabilitada"
      @click="handleAccion"
      >{{ textoAccion }}</BaseBoton
    >
  </div>
</template>

<style scoped>
.base-estado-vacio {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-lg);
  align-items: center;
  padding: var(--espacio-xxl) var(--espacio-lg);
  text-align: center;
}

.base-estado-vacio__icono {
  width: 40px;
  height: 40px;
  color: var(--color-texto-secundario);
}

.base-estado-vacio__descripcion {
  max-width: 480px;
  margin-top: calc(-1 * var(--espacio-sm));
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}

.base-estado-vacio__mensaje {
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
}
</style>
