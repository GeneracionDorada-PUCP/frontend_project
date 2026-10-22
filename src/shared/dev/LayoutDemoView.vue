<script setup lang="ts">
import AppLayout from '@/shared/components/layout/AppLayout.vue';
</script>

<template>
  <AppLayout
    nombre-institucion="Colegio de Ejemplo"
    :roles="['DEMO']"
    usuario-nombre="Usuario de Prueba"
    usuario-rol="Rol de prueba"
    anio-escolar="2026"
  >
    <p>Contenido de la pantalla</p>
  </AppLayout>
</template>
