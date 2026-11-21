<script setup lang="ts">
import { computed, useId } from 'vue';

interface Props {
  valor: string | number | boolean;
  id?: string;
  nombre?: string;
  etiqueta?: string;
  deshabilitado?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  nombre: undefined,
  etiqueta: undefined,
  deshabilitado: false,
});

const modelo = defineModel<string | number | boolean | null>({ default: null });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
const seleccionado = computed(() => modelo.value === props.valor);

function handleSeleccionar(): void {
  if (!props.deshabilitado) {
    modelo.value = props.valor;
  }
}
</script>

<template>
  <label
    :for="idControl"
    class="base-radio"
    :class="{ 'base-radio--deshabilitado': deshabilitado }"
  >
    <input
      :id="idControl"
      type="radio"
      class="base-radio__nativo"
      :name="nombre"
      :value="valor"
      :checked="seleccionado"
      :disabled="deshabilitado"
      @change="handleSeleccionar"
    />
    <span
      class="base-radio__circulo"
      :class="{ 'base-radio__circulo--seleccionado': seleccionado }"
      aria-hidden="true"
    >
      <span v-if="seleccionado" class="base-radio__punto" />
    </span>
    <span v-if="etiqueta || $slots.default" class="base-radio__etiqueta">
      <slot>{{ etiqueta }}</slot>
    </span>
  </label>
</template>

<style scoped>
.base-radio {
  position: relative;
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-height: var(--alto-control-sm);
  cursor: pointer;
  user-select: none;
}

.base-radio--deshabilitado {
  cursor: not-allowed;
}

.base-radio__nativo {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.base-radio__circulo {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--icono-md);
  height: var(--icono-md);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-circulo);
  transition: border-color var(--transicion-hover) ease-out;
}

.base-radio__circulo--seleccionado {
  border-color: var(--color-primario);
}

.base-radio__punto {
  width: 10px;
  height: 10px;
  background-color: var(--color-primario);
  border-radius: var(--radio-circulo);
}

.base-radio__nativo:focus-visible + .base-radio__circulo {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-radio--deshabilitado .base-radio__circulo {
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.base-radio--deshabilitado .base-radio__punto {
  background-color: var(--color-deshabilitado-texto);
}

.base-radio__etiqueta {
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-radio--deshabilitado .base-radio__etiqueta {
  color: var(--color-deshabilitado-texto);
}

@media (prefers-reduced-motion: reduce) {
  .base-radio__circulo {
    transition: none;
  }
}
</style>
