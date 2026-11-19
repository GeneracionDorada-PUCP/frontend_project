<script setup lang="ts">
import { ChartColumn, ClipboardList, FileCheck2 } from '@lucide/vue';

import BasePestanas from '@/shared/components/layout/BasePestanas.vue';
import type { Pestana } from '@/shared/components/layout/tipos';

const PESTANAS: Pestana[] = [
  {
    valor: 'registro',
    etiqueta: 'Registro diario',
    icono: ClipboardList,
    to: { name: 'tutor-asistencia' },
  },
  {
    valor: 'reporte',
    etiqueta: 'Reporte',
    icono: ChartColumn,
    to: { name: 'tutor-asistencia-reporte' },
  },
  {
    valor: 'justificaciones',
    etiqueta: 'Justificaciones',
    icono: FileCheck2,
    to: { name: 'tutor-asistencia-justificaciones' },
  },
];
</script>

<template>
  <BasePestanas
    :pestanas="PESTANAS"
    etiqueta="Secciones de asistencia"
    class="pestanas-asistencia"
  />
</template>

<style scoped>
/* La barra no deja espacio propio: cada pantalla decide cuánto separa las pestañas de su contenido. */
.pestanas-asistencia {
  margin-bottom: var(--espacio-xl);
}
</style>
