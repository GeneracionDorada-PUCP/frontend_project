<script setup lang="ts">
import type { Component } from 'vue';
import { LoaderCircle } from '@lucide/vue';

interface Props {
  variante?: 'primario' | 'secundario' | 'cancelar' | 'eliminar' | 'texto';
  tamano?: 'normal' | 'sm';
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
  tamano: 'normal',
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
      {
        'base-boton--sm': tamano === 'sm',
        'base-boton--icono-derecha': posicionIcono === 'derecha',
        'base-boton--bloque': bloque,
      },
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
  gap: var(--espaciado-sm);
  height: var(--alto-control);
  padding: 0 var(--espaciado-lg);
  font-family: var(--fuente-base);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-medio);
  white-space: nowrap;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: var(--radio-sm);
  transition:
    filter var(--transicion-hover) ease-out,
    box-shadow var(--transicion-hover) ease-out,
    background-color var(--transicion-hover) ease-out,
    transform var(--transicion-activo) ease-out;
}

.base-boton--sm {
  height: var(--alto-control-sm);
  padding: 0 var(--espaciado-md);
  font-size: var(--fuente-secundario);
}

.base-boton:hover:not(:disabled) {
  filter: brightness(0.95);
}

/* Anexo v4.1 §5.3: primario = brillo + sombra; secundario = fondo tintado (solo con puntero) */
@media (hover: hover) {
  .base-boton--primario:hover:not(:disabled) {
    box-shadow: var(--sombra-boton-primario);
  }

  .base-boton--secundario:hover:not(:disabled) {
    background-color: var(--color-primario-5);
    filter: none;
  }
}

.base-boton:active:not(:disabled) {
  box-shadow: none;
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
  background-color: var(--boton-primario-fondo);
}

.base-boton--secundario {
  color: var(--color-primario);
  background-color: var(--boton-secundario-fondo);
  border-color: var(--color-primario-35);
}

.base-boton--cancelar {
  color: var(--color-texto-inverso);
  background-color: var(--boton-cancelar-fondo);
}

.base-boton--eliminar {
  color: var(--color-texto-inverso);
  background-color: var(--boton-eliminar-fondo);
}

.base-boton--texto {
  height: auto;
  padding: 0;
  font-size: var(--fuente-secundario);
  font-weight: var(--peso-medio);
  color: var(--color-primario);
  background-color: transparent;
  border-color: transparent;
}

.base-boton--texto:hover:not(:disabled) {
  text-decoration: underline;
  background-color: transparent;
  filter: none;
}

.base-boton--texto:active:not(:disabled) {
  transform: none;
}

.base-boton--texto .base-boton__icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.base-boton:disabled:not([aria-busy='true']) {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--boton-deshabilitado-fondo);
  border-color: transparent;
}

.base-boton:disabled[aria-busy='true'] {
  cursor: not-allowed;
}

.base-boton:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-boton__icono {
  flex-shrink: 0;
  width: var(--icono-md);
  height: var(--icono-md);
}

.base-boton__giro {
  width: var(--icono-sm);
  height: var(--icono-sm);
  animation: base-boton-giro 1s linear infinite;
}

@keyframes base-boton-giro {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .base-boton {
    transition: none;
  }

  .base-boton__giro {
    animation-duration: 3s;
  }
}
</style>
