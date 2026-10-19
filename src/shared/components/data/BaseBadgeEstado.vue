<script setup lang="ts">
import { computed } from 'vue';

import { ESTADOS, type EstadoBadge } from './estados';

interface Props {
  estado: EstadoBadge;
  /** Reemplaza el texto por defecto del estado; el tono se conserva. */
  etiqueta?: string;
}

const props = withDefaults(defineProps<Props>(), {
  etiqueta: undefined,
});

const definicion = computed(() => ESTADOS[props.estado]);
const texto = computed(() => props.etiqueta ?? definicion.value.etiqueta);
</script>

<template>
  <span class="base-badge-estado" :class="`base-badge-estado--${definicion.tono}`">{{
    texto
  }}</span>
</template>

<style scoped>
.base-badge-estado {
  --badge-color: var(--color-texto-secundario);
  --badge-texto: var(--color-texto);

  display: inline-flex;
  align-items: center;
  padding: var(--espacio-xs) var(--espacio-md);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  line-height: 1.5;
  color: var(--badge-texto);
  white-space: nowrap;
  background-color: color-mix(in srgb, var(--badge-color) 14%, transparent);
  border-radius: var(--radio-pildora);
}

.base-badge-estado--exito {
  --badge-color: var(--color-exito);
  --badge-texto: var(--color-exito-texto);
}

.base-badge-estado--advertencia {
  --badge-color: var(--color-advertencia);
  --badge-texto: var(--color-advertencia-texto);
}

.base-badge-estado--error {
  --badge-color: var(--color-error);
  --badge-texto: var(--color-error);
}

.base-badge-estado--info {
  --badge-color: var(--color-info);
  --badge-texto: var(--color-info);
}
</style>
