<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue';

interface Props {
  texto?: string;
  /**
   * Variantes de tamaño según Sección 7.4.1:
   * - `pequeno` / `boton`: 16 px (`--icono-sm`)
   * - `normal` / `seccion`: 24 px (`--icono-lg`)
   * - `grande` / `pagina`: 40 px (`--icono-xl`)
   */
  tamano?: 'pequeno' | 'boton' | 'normal' | 'seccion' | 'grande' | 'pagina';
}

withDefaults(defineProps<Props>(), {
  texto: 'Cargando información...',
  tamano: 'normal',
});
</script>

<template>
  <div class="base-loader" :class="`base-loader--${tamano}`" role="status" aria-live="polite">
    <LoaderCircle class="base-loader__icono" aria-hidden="true" />
    <span v-if="texto" class="base-loader__texto">{{ texto }}</span>
  </div>
</template>

<style scoped>
.base-loader {
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-sm);
  align-items: center;
  justify-content: center;
  color: var(--color-texto-secundario);
}

.base-loader__icono {
  flex-shrink: 0;
  color: var(--color-primario);
  animation: base-loader-giro 800ms linear infinite;
}

.base-loader__texto {
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
  text-align: center;
}

/* 16 px: En botón */
.base-loader--pequeno,
.base-loader--boton {
  flex-direction: row;
  gap: var(--espaciado-sm);
  padding: 0;
}

.base-loader--pequeno .base-loader__icono,
.base-loader--boton .base-loader__icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
  color: currentColor;
}

/* 24 px: De sección (normal) */
.base-loader--normal,
.base-loader--seccion {
  padding: var(--espaciado-2xl);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio-md);
}

.base-loader--normal .base-loader__icono,
.base-loader--seccion .base-loader__icono {
  width: var(--icono-lg);
  height: var(--icono-lg);
}

/* 40 px: De página (grande) */
.base-loader--grande,
.base-loader--pagina {
  padding: var(--espaciado-3xl) var(--espaciado-2xl);
}

.base-loader--grande .base-loader__icono,
.base-loader--pagina .base-loader__icono {
  width: var(--icono-xl);
  height: var(--icono-xl);
}

@keyframes base-loader-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-loader__icono {
    animation-duration: 2.4s;
  }
}
</style>
