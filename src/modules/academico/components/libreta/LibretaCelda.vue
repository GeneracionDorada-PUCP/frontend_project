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
  padding: 1px 8px;
  border-radius: var(--radio-pildora);
  background: #fef3c7;
  color: var(--color-advertencia-texto);
  font-size: var(--texto-pequeno);
  font-weight: 500;
  white-space: nowrap;
}
.celda--exo {
  padding: 1px 8px;
  border-radius: var(--radio-pildora);
  background: #e2e8f0;
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  font-weight: 600;
}
.celda--no-trabajada {
  color: var(--color-texto-secundario);
  font-size: var(--texto-pequeno);
  white-space: nowrap;
}
</style>
