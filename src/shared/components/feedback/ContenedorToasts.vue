<script setup lang="ts">
import { useNotificacionesStore } from '../../stores/useNotificacionesStore';
import BaseToast from './BaseToast.vue';

const notificaciones = useNotificacionesStore();
</script>

<template>
  <Teleport to="body">
    <TransitionGroup name="toast" tag="div" class="contenedor-toasts">
      <BaseToast
        v-for="notificacion in notificaciones.visibles"
        :key="notificacion.id"
        :tipo="notificacion.tipo"
        :mensaje="notificacion.mensaje"
        :duracion="4000"
        @cerrar="notificaciones.quitar(notificacion.id)"
      />
    </TransitionGroup>
  </Teleport>
</template>

<style scoped>
.contenedor-toasts {
  position: fixed;
  top: var(--espaciado-lg);
  right: var(--espaciado-lg);
  z-index: var(--capa-toast);
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  max-width: calc(100vw - 2 * var(--espaciado-lg));
  pointer-events: none;
}

.toast-enter-active {
  transition:
    transform var(--transicion-entrada) ease-out,
    opacity var(--transicion-entrada) ease-out;
}

.toast-leave-active {
  transition:
    transform var(--transicion-salida) ease-in,
    opacity var(--transicion-salida) ease-in;
}

.toast-move {
  transition: transform var(--transicion-foco) ease-out;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(24px);
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active,
  .toast-move {
    transition: none;
  }
}
</style>
