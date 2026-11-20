<script setup lang="ts">
import { computed } from 'vue';
import PageHeader from '@/shared/components/layout/PageHeader.vue';
import { useAuthStore } from '@/modules/auth/stores/authStore';
import LibretaConsulta from '../components/libreta/LibretaConsulta.vue';

const authStore = useAuthStore();
const titulo = computed(() =>
  authStore.rolPrincipal?.trim().toLowerCase() === 'tutor'
    ? 'Libreta de mi sección'
    : 'Libreta de notas',
);
</script>

<template>
  <section class="academico-pagina">
    <PageHeader
      :titulo="titulo"
      subtitulo="Consulta la situación académica del estudiante por curso, entregable y periodo."
    />
    <LibretaConsulta />
  </section>
</template>

<style src="../styles/academico.css"></style>
