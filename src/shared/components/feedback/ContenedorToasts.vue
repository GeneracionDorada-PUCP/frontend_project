<script setup lang="ts">
import { useNotificacionesStore } from '../../stores/useNotificacionesStore';
import BaseToast from './BaseToast.vue';

const notificaciones = useNotificacionesStore();
</script>

<template>
  <Teleport to="body">
    <div class="contenedor-toasts">
      <BaseToast
        v-for="notificacion in notificaciones.visibles"
        :key="notificacion.id"
        :tipo="notificacion.tipo"
        :mensaje="notificacion.mensaje"
        :duracion="notificacion.duracion"
        @cerrar="notificaciones.quitar(notificacion.id)"
      />
    </div>
  </Teleport>
</template>

<style scoped>
.contenedor-toasts {
  position: fixed;
  top: var(--espacio-xxl);
  right: var(--espacio-xxl);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--espacio-md);
  max-width: calc(100vw - 2 * var(--espacio-xxl));
  pointer-events: none;
}
</style>
