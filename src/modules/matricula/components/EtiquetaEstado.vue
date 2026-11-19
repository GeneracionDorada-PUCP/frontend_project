<script setup lang="ts">
import { computed } from 'vue';

import type { EstadoCobro } from '@/modules/financiero/types/Pago';
import type { EstadoProceso, EtapaContinuidad } from '@/modules/matricula/types/Matricula';
import {
  ETIQUETA_ESTADO_COBRO,
  ETIQUETA_ESTADO_PROCESO,
  ETIQUETA_ETAPA_CONTINUIDAD,
} from '@/modules/matricula/utils/formato';

interface Props {
  estado: EstadoProceso | EstadoCobro | EtapaContinuidad;
  /** "proceso": etapa de la matrícula; "cobro": estado de un pago; "etapa_continuidad": etapa del año por abrir. */
  tipo?: 'proceso' | 'cobro' | 'etapa_continuidad';
}

const props = withDefaults(defineProps<Props>(), { tipo: 'proceso' });

const texto = computed(() => {
  // CONFIRMADA siempre se muestra como "Matriculado" (verde, idéntico al badge de MATRICULADO)
  if (props.estado === 'CONFIRMADA'){ return 'Matriculado'};
  if (props.tipo === 'etapa_continuidad' || props.estado in ETIQUETA_ETAPA_CONTINUIDAD) {
    if (ETIQUETA_ETAPA_CONTINUIDAD[props.estado as string]) {
      return ETIQUETA_ETAPA_CONTINUIDAD[props.estado as string];
    }
  }
  return props.tipo === 'proceso'
    ? ETIQUETA_ESTADO_PROCESO[props.estado as EstadoProceso] ?? props.estado
    : ETIQUETA_ESTADO_COBRO[props.estado as EstadoCobro] ?? props.estado;
});

const VARIANTES: Record<string, string> = {
  SIN_INICIAR: 'neutro',
  OBSERVADA: 'advertencia',
  PENDIENTE_VALIDACION: 'error',
  PENDIENTE_PAGO: 'neutro',
  MATRICULADO: 'exito',
  CONFIRMADA: 'exito',
  ANULADA: 'neutro',
  RETIRADO: 'neutro',
  PENDIENTE: 'neutro',
  PAGADO: 'exito',
  VENCIDO: 'error',
  NO_PARTICIPANTE: 'neutro',
  PENDIENTE_CONFIRMACION_FICHA: 'neutro',
  PENDIENTE_VALIDACION_FICHA: 'error',
  PENDIENTE_VALIDACION_DESCUENTO: 'azul',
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

.etiqueta-estado--azul {
  --etiqueta-color: #2563eb;
}
</style>
