<script setup lang="ts">
import type { Component } from 'vue';
import { LoaderCircle } from '@lucide/vue';

interface Props {
  variante?: 'primario' | 'secundario' | 'cancelar' | 'eliminar';
  tipo?: 'button' | 'submit' | 'reset';
  deshabilitado?: boolean;
  cargando?: boolean;
  icono?: Component;
  posicionIcono?: 'izquierda' | 'derecha';
  /** Ocupa todo el ancho del contenedor; la altura sigue siendo la misma. */
  bloque?: boolean;
}

withDefaults(defineProps<Props>(), {
  variante: 'primario',
  tipo: 'button',
  deshabilitado: false,
  cargando: false,
  icono: undefined,
  posicionIcono: 'izquierda',
  bloque: false,
});
</script>

<template>
  <button
    class="base-boton"
    :class="[
      `base-boton--${variante}`,
      { 'base-boton--icono-derecha': posicionIcono === 'derecha', 'base-boton--bloque': bloque },
    ]"
    :type="tipo"
    :disabled="deshabilitado || cargando"
    :aria-busy="cargando ? 'true' : undefined"
  >
    <LoaderCircle v-if="cargando" class="base-boton__icono base-boton__giro" aria-hidden="true" />
    <component :is="icono" v-else-if="icono" class="base-boton__icono" aria-hidden="true" />
    <span><slot /></span>
  </button>
</template>

<style scoped>
.base-boton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-sm);
  height: var(--alto-control);
  padding: 0 var(--espacio-lg);
  font-size: var(--texto-normal);
  font-weight: 400;
  white-space: nowrap;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: var(--radio);
  transition:
    filter 150ms,
    transform 50ms;
}

.base-boton:hover:not(:disabled) {
  filter: brightness(0.95);
}

.base-boton:active:not(:disabled) {
  transform: translateY(1px);
}

.base-boton--icono-derecha {
  flex-direction: row-reverse;
}

.base-boton--bloque {
  display: flex;
  width: 100%;
}

.base-boton--primario {
  color: var(--color-texto-inverso);
  background-color: var(--color-primario);
}

.base-boton--secundario {
  color: var(--color-primario);
  background-color: var(--color-superficie);
  border-color: var(--color-campo-borde);
}

.base-boton--cancelar {
  color: var(--color-texto-inverso);
  background-color: var(--color-neutro-boton);
}

.base-boton--eliminar {
  color: var(--color-texto-inverso);
  background-color: var(--color-error);
}

.base-boton:disabled {
  color: var(--color-texto-deshabilitado);
  cursor: not-allowed;
  background-color: var(--color-deshabilitado);
  border-color: transparent;
}

.base-boton:focus-visible {
  outline: 2px solid var(--color-primario);
  outline-offset: 2px;
}

.base-boton__icono {
  flex-shrink: 0;
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.base-boton__giro {
  animation: base-boton-giro 1s linear infinite;
}

@keyframes base-boton-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-boton__giro {
    animation-duration: 3s;
  }
}
</style>
