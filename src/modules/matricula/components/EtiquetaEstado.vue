<script setup lang="ts">
import { computed } from 'vue';

import type { EstadoCobro } from '@/modules/financiero/types/Pago';
import type { EstadoProceso } from '@/modules/matricula/types/Matricula';
import { ETIQUETA_ESTADO_COBRO, ETIQUETA_ESTADO_PROCESO } from '@/modules/matricula/utils/formato';

interface Props {
  estado: EstadoProceso | EstadoCobro;
  /** "proceso": etapa de la matrícula; "cobro": estado de un pago. */
  tipo?: 'proceso' | 'cobro';
}

const props = withDefaults(defineProps<Props>(), { tipo: 'proceso' });

const texto = computed(() =>
  props.tipo === 'proceso'
    ? ETIQUETA_ESTADO_PROCESO[props.estado as EstadoProceso]
    : ETIQUETA_ESTADO_COBRO[props.estado as EstadoCobro],
);

const VARIANTES: Record<string, string> = {
  SIN_INICIAR: 'primario',
  OBSERVADA: 'advertencia',
  PENDIENTE_VALIDACION: 'error',
  PENDIENTE_PAGO: 'primario',
  MATRICULADO: 'exito',
  ANULADA: 'neutro',
  RETIRADO: 'neutro',
  PENDIENTE: 'advertencia',
  PAGADO: 'exito',
  VENCIDO: 'error',
  NO_PARTICIPANTE: 'neutro',
};

const variante = computed(() => VARIANTES[props.estado] ?? 'neutro');
</script>

<template>
  <span class="etiqueta-estado" :class="`etiqueta-estado--${variante}`">{{ texto }}</span>
</template>

<style scoped>
.etiqueta-estado {
  --etiqueta-color: var(--color-advertencia);

  display: inline-flex;
  align-items: center;
  gap: var(--espacio-xs);
  padding: 2px var(--espacio-sm);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  line-height: 1.6;
  color: var(--etiqueta-color);
  background-color: color-mix(in srgb, var(--etiqueta-color) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--etiqueta-color) 35%, transparent);
  border-radius: 999px;
}

/* El punto acompaña al texto: el estado nunca depende solo del color (Estándar GUI 2.1). */
.etiqueta-estado::before {
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  content: '';
  background-color: currentcolor;
  border-radius: 50%;
}

.etiqueta-estado--primario {
  --etiqueta-color: var(--color-primario);
}

.etiqueta-estado--exito {
  --etiqueta-color: var(--color-exito);
}

.etiqueta-estado--error {
  --etiqueta-color: var(--color-error);
}

.etiqueta-estado--neutro {
  --etiqueta-color: var(--color-texto-secundario);
}
</style>
