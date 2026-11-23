<script setup lang="ts">
import { computed } from 'vue';

import { ESTADOS, type EstadoBadge } from './estados';

interface Props {
  estado: EstadoBadge;
  /** Reemplaza el texto por defecto del estado; el tono se conserva. */
  etiqueta?: string;
  /** Variante grande (32 px, 16 px / 600) para énfasis en matrices de logro (Sección 5.2). */
  tamano?: 'normal' | 'grande';
}

const props = withDefaults(defineProps<Props>(), {
  etiqueta: undefined,
  tamano: 'normal',
});

const definicion = computed(() => ESTADOS[props.estado]);
const texto = computed(() => props.etiqueta ?? definicion.value.etiqueta);
</script>

<template>
  <span
    class="base-badge-estado"
    :class="[
      `base-badge-estado--${definicion.tono}`,
      { 'base-badge-estado--grande': tamano === 'grande' },
    ]"
    >{{ texto }}</span
  >
</template>

<style scoped>
.base-badge-estado {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-family: var(--fuente-base);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--estado-inactivo-texto);
  white-space: nowrap;
  background-color: var(--estado-inactivo-fondo);
  border: none;
  border-radius: var(--radio-pill);
}

.base-badge-estado--grande {
  min-height: var(--alto-control-sm);
  padding: var(--espaciado-xs) var(--espaciado-md);
  font-size: var(--fuente-cuerpo);
  font-weight: var(--peso-enfasis);
}

.base-badge-estado--neutro {
  color: var(--estado-inactivo-texto);
  background-color: var(--estado-inactivo-fondo);
}

.base-badge-estado--exito {
  color: var(--color-exito);
  background-color: var(--color-exito-15);
}

.base-badge-estado--advertencia {
  color: var(--color-advertencia-texto);
  background-color: var(--color-advertencia-15);
}

.base-badge-estado--error {
  color: var(--color-error);
  background-color: var(--color-error-15);
}

.base-badge-estado--info {
  color: var(--color-info);
  background-color: var(--color-info-15);
}
</style>
