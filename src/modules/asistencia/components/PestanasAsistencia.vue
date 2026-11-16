<script setup lang="ts">
import { ChartColumn, ClipboardList, FileCheck2 } from '@lucide/vue';
</script>

<template>
  <nav class="pestanas-asistencia" aria-label="Secciones de asistencia">
    <RouterLink
      :to="{ name: 'tutor-asistencia' }"
      class="pestanas-asistencia__enlace"
      exact-active-class="pestanas-asistencia__enlace--activo"
    >
      <ClipboardList aria-hidden="true" />
      Registro diario
    </RouterLink>
    <RouterLink
      :to="{ name: 'tutor-asistencia-reporte' }"
      class="pestanas-asistencia__enlace"
      exact-active-class="pestanas-asistencia__enlace--activo"
    >
      <ChartColumn aria-hidden="true" />
      Reporte
    </RouterLink>
    <RouterLink
      :to="{ name: 'tutor-asistencia-justificaciones' }"
      class="pestanas-asistencia__enlace"
      exact-active-class="pestanas-asistencia__enlace--activo"
    >
      <FileCheck2 aria-hidden="true" />
      Justificaciones
    </RouterLink>
  </nav>
</template>

<style scoped>
.pestanas-asistencia {
  display: flex;
  gap: var(--espacio-lg);
  margin-bottom: var(--espacio-xl);
  border-bottom: 1px solid var(--color-borde);
}

.pestanas-asistencia__enlace {
  display: inline-flex;
  gap: var(--espacio-sm);
  align-items: center;
  padding: var(--espacio-sm) var(--espacio-xs);
  margin-bottom: -1px;
  font-size: var(--texto-normal);
  color: var(--color-texto-secundario);
  text-decoration: none;
  border-bottom: 2px solid transparent;
}

.pestanas-asistencia__enlace:hover {
  color: var(--color-texto);
}

.pestanas-asistencia__enlace svg {
  width: var(--tamano-icono);
  height: var(--tamano-icono);
}

.pestanas-asistencia__enlace--activo {
  font-weight: 700;
  color: var(--color-primario);
  border-bottom-color: var(--color-primario);
}
</style>
