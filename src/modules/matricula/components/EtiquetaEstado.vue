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
/* 5.2 Badges de estado: padding 4px×8px, radio pill, texto 12px/400, sin bordes, sin punto decorativo */
.etiqueta-estado {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  font-family: var(--fuente-base);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-normal);
  line-height: var(--interlineado-base);
  color: var(--color-advertencia-texto);
  white-space: nowrap;
  background-color: var(--color-advertencia-15);
  border: none;
  border-radius: var(--radio-pill);
}

.etiqueta-estado--primario,
.etiqueta-estado--azul {
  color: var(--color-info);
  background-color: var(--color-info-15);
}

.etiqueta-estado--exito {
  color: var(--color-exito);
  background-color: var(--color-exito-15);
}

.etiqueta-estado--advertencia {
  color: var(--color-advertencia-texto);
  background-color: var(--color-advertencia-15);
}

.etiqueta-estado--error {
  color: var(--color-error);
  background-color: var(--color-error-15);
}

.etiqueta-estado--neutro {
  color: var(--estado-inactivo-texto);
  background-color: var(--estado-inactivo-fondo);
}
</style>
