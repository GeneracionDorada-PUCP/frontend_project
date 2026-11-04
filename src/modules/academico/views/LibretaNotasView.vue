<script setup lang="ts">
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import LibretaConsulta from '../components/libreta/LibretaConsulta.vue';
</script>

<template>
  <section class="academico-pagina">
    <PageHeader
      titulo="Libreta de notas"
      subtitulo="Consulta la situación académica del estudiante por curso, entregable y periodo."
    />
    <LibretaConsulta />
  </section>
</template>

<style src="../styles/academico.css"></style>
