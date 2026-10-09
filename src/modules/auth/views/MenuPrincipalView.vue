<script setup lang="ts">
import { useAuthStore } from '@/modules/auth/stores/authStore';

const authStore = useAuthStore();
</script>

<template>
  <section>
    <h1>Bienvenido, {{ authStore.nombreCompleto }}</h1>
    <p>Rol: {{ authStore.rolPrincipal }}</p>
    <p>Esta es la pantalla de inicio. Los módulos se agregan en los siguientes sprints.</p>
  </section>
</template>
