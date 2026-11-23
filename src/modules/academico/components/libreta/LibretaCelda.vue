<script setup lang="ts">
import type { EstadoCeldaLibreta } from '../../types/LibretaNotas';

interface Props {
  estado: EstadoCeldaLibreta;
  resultado?: string | null;
}

withDefaults(defineProps<Props>(), { resultado: null });
</script>

<template>
  <strong v-if="estado === 'CALIFICADO'" class="celda celda--nota">{{ resultado }}</strong>
  <span v-else-if="estado === 'PENDIENTE'" class="celda celda--pendiente">Pendiente</span>
  <span v-else-if="estado === 'EXONERADO'" class="celda celda--exo" title="Exonerado">EXO</span>
  <span v-else-if="estado === 'NO_VERIFICABLE'" class="celda celda--pendiente">Por verificar</span>
  <span v-else-if="estado === 'NO_TRABAJADA'" class="celda celda--no-trabajada">No trabajada</span>
</template>

<style scoped>
.celda--nota {
  font-variant-numeric: tabular-nums;
}
.celda--pendiente {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--estado-pendiente-fondo);
  color: var(--estado-pendiente-texto);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
  white-space: nowrap;
}
.celda--exo {
  display: inline-flex;
  align-items: center;
  padding: var(--espaciado-xs) var(--espaciado-sm);
  border-radius: var(--radio-pill);
  background: var(--logro-exonerado-fondo);
  color: var(--logro-exonerado-texto);
  font-size: var(--fuente-pequeno);
  font-weight: var(--peso-enfasis);
  text-transform: uppercase;
}
.celda--no-trabajada {
  color: var(--color-texto-secundario);
  font-size: var(--fuente-pequeno);
  white-space: nowrap;
}
</style>
