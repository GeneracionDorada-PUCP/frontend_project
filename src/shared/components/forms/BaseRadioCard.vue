<script setup lang="ts">
import { computed, useId } from 'vue';

interface Props {
  valor: string | number | boolean;
  titulo: string;
  descripcion?: string;
  id?: string;
  nombre?: string;
  deshabilitado?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  descripcion: undefined,
  id: undefined,
  nombre: undefined,
  deshabilitado: false,
});

const modelo = defineModel<string | number | boolean | null>({ default: null });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
const seleccionada = computed(() => modelo.value === props.valor);

function handleSeleccionar(): void {
  if (!props.deshabilitado) {
    modelo.value = props.valor;
  }
}
</script>

<template>
  <label
    :for="idControl"
    class="base-radio-card"
    :class="{
      'base-radio-card--seleccionada': seleccionada,
      'base-radio-card--deshabilitada': deshabilitado,
    }"
  >
    <input
      :id="idControl"
      type="radio"
      class="base-radio-card__nativo"
      :name="nombre"
      :value="valor"
      :checked="seleccionada"
      :disabled="deshabilitado"
      @change="handleSeleccionar"
    />

    <div class="base-radio-card__cabecera">
      <span class="base-radio-card__titulo">{{ titulo }}</span>
      <span
        class="base-radio-card__indicador"
        :class="{ 'base-radio-card__indicador--seleccionado': seleccionada }"
        aria-hidden="true"
      >
        <span v-if="seleccionada" class="base-radio-card__punto" />
      </span>
    </div>

    <p v-if="descripcion" class="base-radio-card__descripcion">{{ descripcion }}</p>
    <slot />
  </label>
</template>

<style scoped>
.base-radio-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--espaciado-xs);
  padding: var(--espaciado-lg);
  cursor: pointer;
  user-select: none;
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-md);
  transition:
    border-color var(--transicion-hover) ease-out,
    background-color var(--transicion-hover) ease-out,
    box-shadow var(--transicion-foco) ease-out;
}

.base-radio-card:hover:not(.base-radio-card--deshabilitada) {
  border-color: var(--color-primario);
}

.base-radio-card--seleccionada {
  background-color: var(--color-primario-8);
  border-color: var(--color-primario);
  box-shadow: var(--anillo-foco);
}

.base-radio-card:has(.base-radio-card__nativo:focus-visible) {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-radio-card--deshabilitada {
  color: var(--color-deshabilitado-texto);
  cursor: not-allowed;
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
  box-shadow: none;
}

.base-radio-card__nativo {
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

.base-radio-card__cabecera {
  display: flex;
  gap: var(--espaciado-sm);
  align-items: flex-start;
  justify-content: space-between;
}

.base-radio-card__titulo {
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-radio-card--deshabilitada .base-radio-card__titulo {
  color: var(--color-deshabilitado-texto);
}

.base-radio-card__indicador {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--icono-md);
  height: var(--icono-md);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-circulo);
}

.base-radio-card__indicador--seleccionado {
  border-color: var(--color-primario);
}

.base-radio-card__punto {
  width: 10px;
  height: 10px;
  background-color: var(--color-primario);
  border-radius: var(--radio-circulo);
}

.base-radio-card--deshabilitada .base-radio-card__indicador {
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.base-radio-card--deshabilitada .base-radio-card__punto {
  background-color: var(--color-deshabilitado-texto);
}

.base-radio-card__descripcion {
  font-size: var(--fuente-secundario);
  line-height: var(--interlineado-base);
  color: var(--color-texto-secundario);
}

.base-radio-card--deshabilitada .base-radio-card__descripcion {
  color: var(--color-deshabilitado-texto);
}

@media (prefers-reduced-motion: reduce) {
  .base-radio-card {
    transition: none;
  }
}
</style>
