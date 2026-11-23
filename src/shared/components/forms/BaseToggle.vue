<script setup lang="ts">
import { computed, useId } from 'vue';

interface Props {
  id?: string;
  etiqueta?: string;
  deshabilitado?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  deshabilitado: false,
});

const encendido = defineModel<boolean>({ default: false });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);

function handleAlternar(): void {
  if (!props.deshabilitado) {
    encendido.value = !encendido.value;
  }
}
</script>

<template>
  <div class="base-toggle" :class="{ 'base-toggle--deshabilitado': deshabilitado }">
    <button
      :id="idControl"
      type="button"
      role="switch"
      class="base-toggle__pista"
      :class="{ 'base-toggle__pista--encendido': encendido }"
      :aria-checked="encendido"
      :aria-label="etiqueta"
      :disabled="deshabilitado"
      @click="handleAlternar"
    >
      <span class="base-toggle__perilla" aria-hidden="true" />
    </button>
    <label
      v-if="etiqueta || $slots.default"
      :for="idControl"
      class="base-toggle__etiqueta"
    >
      <slot>{{ etiqueta }}</slot>
    </label>
  </div>
</template>

<style scoped>
.base-toggle {
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-height: var(--alto-control-sm);
}

.base-toggle__pista {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  width: var(--alto-control);
  height: var(--icono-lg);
  padding: 2px;
  cursor: pointer;
  background-color: var(--color-borde-campo);
  border: none;
  border-radius: var(--radio-pill);
  transition: background-color var(--transicion-foco) ease-out;
}

.base-toggle__pista--encendido {
  background-color: var(--color-primario);
}

.base-toggle__pista:focus-visible {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-toggle__pista:disabled {
  cursor: not-allowed;
  background-color: var(--color-deshabilitado-fondo);
}

.base-toggle__perilla {
  width: var(--icono-md);
  height: var(--icono-md);
  background-color: var(--color-superficie);
  border-radius: var(--radio-circulo);
  transition: transform var(--transicion-foco) ease-out;
}

.base-toggle__pista--encendido .base-toggle__perilla {
  transform: translateX(16px);
}

.base-toggle__pista:disabled .base-toggle__perilla {
  opacity: 0.7;
}

.base-toggle__etiqueta {
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
  cursor: pointer;
}

.base-toggle--deshabilitado .base-toggle__etiqueta {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
}

@media (prefers-reduced-motion: reduce) {
  .base-toggle__pista,
  .base-toggle__perilla {
    transition: none;
  }
}
</style>
