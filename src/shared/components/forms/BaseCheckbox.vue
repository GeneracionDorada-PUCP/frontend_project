<script setup lang="ts">
import { computed, useId } from 'vue';
import { Check, Minus } from '@lucide/vue';

interface Props {
  id?: string;
  etiqueta?: string;
  indeterminado?: boolean;
  deshabilitado?: boolean;
  obligatorio?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  id: undefined,
  etiqueta: undefined,
  indeterminado: false,
  deshabilitado: false,
  obligatorio: false,
});

const marcado = defineModel<boolean>({ default: false });

const idGenerado = useId();
const idControl = computed(() => props.id ?? idGenerado);
</script>

<template>
  <label
    :for="idControl"
    class="base-checkbox"
    :class="{ 'base-checkbox--deshabilitado': deshabilitado }"
  >
    <input
      :id="idControl"
      v-model="marcado"
      type="checkbox"
      class="base-checkbox__nativo"
      :indeterminate="indeterminado"
      :disabled="deshabilitado"
      :required="obligatorio"
      :aria-checked="indeterminado ? 'mixed' : marcado"
    />
    <span
      class="base-checkbox__caja"
      :class="{
        'base-checkbox__caja--marcado': marcado || indeterminado,
      }"
      aria-hidden="true"
    >
      <Minus v-if="indeterminado" class="base-checkbox__icono" />
      <Check v-else-if="marcado" class="base-checkbox__icono" />
    </span>
    <span v-if="etiqueta || $slots.default" class="base-checkbox__etiqueta">
      <slot>{{ etiqueta }}</slot>
    </span>
  </label>
</template>

<style scoped>
.base-checkbox {
  position: relative;
  display: inline-flex;
  gap: var(--espaciado-sm);
  align-items: center;
  min-height: var(--alto-control-sm);
  cursor: pointer;
  user-select: none;
}

.base-checkbox--deshabilitado {
  cursor: not-allowed;
}

.base-checkbox__nativo {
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

.base-checkbox__caja {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--icono-md);
  height: var(--icono-md);
  color: var(--color-texto-inverso);
  background-color: var(--color-superficie);
  border: 1px solid var(--color-borde-campo);
  border-radius: var(--radio-xs);
  transition:
    background-color var(--transicion-hover) ease-out,
    border-color var(--transicion-hover) ease-out;
}

.base-checkbox__caja--marcado {
  background-color: var(--color-primario);
  border-color: var(--color-primario);
}

.base-checkbox__nativo:focus-visible + .base-checkbox__caja {
  outline: var(--contorno-foco);
  outline-offset: 2px;
}

.base-checkbox--deshabilitado .base-checkbox__caja {
  color: var(--color-deshabilitado-texto);
  background-color: var(--color-superficie-neutra);
  border-color: var(--color-borde-campo);
}

.base-checkbox__icono {
  width: var(--icono-sm);
  height: var(--icono-sm);
}

.base-checkbox__etiqueta {
  font-size: var(--fuente-cuerpo);
  line-height: var(--interlineado-base);
  color: var(--color-texto);
}

.base-checkbox--deshabilitado .base-checkbox__etiqueta {
  color: var(--color-deshabilitado-texto);
}

@media (prefers-reduced-motion: reduce) {
  .base-checkbox__caja {
    transition: none;
  }
}
</style>
