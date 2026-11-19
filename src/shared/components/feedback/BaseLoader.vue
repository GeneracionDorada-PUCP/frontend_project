<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';

interface Props {
  texto?: string;
  tamano?: 'normal' | 'grande' | 'compacto';
}

withDefaults(defineProps<Props>(), {
  texto: 'Cargando información...',
  tamano: 'normal',
});
</script>

<template>
  <div class="base-loader" :class="`base-loader--${tamano}`" role="status" aria-live="polite">
    <LoaderCircle class="base-loader__icono" aria-hidden="true" />
    <span class="base-loader__texto">{{ texto }}</span>
  </div>
</template>

<style scoped>
.base-loader {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-texto-secundario);
}

.base-loader__icono {
  flex-shrink: 0;
  color: var(--color-primario);
  animation: base-loader-giro 1s linear infinite;
}

/* Normal: tarjeta con el ícono y el texto debajo; es la carga estándar de una pantalla o de una zona. */
.base-loader--normal {
  flex-direction: column;
  gap: var(--espacio-md);
  padding: var(--espacio-xxl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.base-loader--normal .base-loader__icono {
  width: 32px;
  height: 32px;
}

.base-loader--normal .base-loader__texto {
  font-size: var(--texto-normal);
}

/* Grande: columna sin cuadro, para modales y para el interior de una tarjeta. */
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

/* Compacto: una fila de poca altura, para avisar la carga mientras el contenido anterior sigue a la vista. */
.base-loader--compacto {
  gap: var(--espacio-sm);
  padding: var(--espacio-md) var(--espacio-lg);
}

.base-loader--compacto .base-loader__icono {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.base-loader--compacto .base-loader__texto {
  font-size: var(--texto-secundario);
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
