<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';

interface Props {
  texto?: string;
  tamano?: 'normal' | 'grande';
}

withDefaults(defineProps<Props>(), {
  texto: 'Cargando información...',
  tamano: 'normal',
});
</script>

<template>
  <div
    class="base-loader"
    :class="`base-loader--${tamano}`"
    role="status"
    aria-live="polite"
  >
    <LoaderCircle class="base-loader__icono" aria-hidden="true" />
    <span class="base-loader__texto">{{ texto }}</span>
  </div>
</template>

<style scoped>
.base-loader {
  display: flex;
  gap: var(--espacio-sm);
  align-items: center;
  justify-content: center;
  padding: var(--espacio-xl) 0;
  color: var(--color-texto-secundario);
}

.base-loader__icono {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  color: var(--color-primario);
  animation: base-loader-giro 1s linear infinite;
}

.base-loader__texto {
  font-size: var(--texto-secundario);
}

/* Variante grande para modales y vistas completas */
.base-loader--grande {
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-xxl) var(--espacio-lg);
}

.base-loader--grande .base-loader__icono {
  width: 44px;
  height: 44px;
}

.base-loader--grande .base-loader__texto {
  font-size: var(--texto-subtitulo, 18px);
  font-weight: 500;
  color: var(--color-texto);
  text-align: center;
}

@keyframes base-loader-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-loader__icono {
    animation-duration: 3s;
  }
}
</style>

